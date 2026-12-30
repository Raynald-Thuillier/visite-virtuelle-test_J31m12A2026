/*
 * Copyright 2016 Google Inc. All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
'use strict';

(function() {
  var Marzipano = window.Marzipano;
  var bowser = window.bowser;
  var screenfull = window.screenfull;
  var data = window.APP_DATA;

  // Grab elements from DOM.
  var panoElement = document.querySelector('#pano');
  var sceneNameElement = document.querySelector('#titleBar .sceneName');
  var floatingSceneListElement = document.querySelector('#floatingSceneList');
  var floatingSceneNavElement = document.querySelector('#floatingSceneNav');
  var floatingSceneNavToggleElement = document.querySelector('#floatingSceneNavToggle');
  var fullscreenToggleElement = document.querySelector('#fullscreenToggle');
  var cornerNavUpElement = document.querySelector('#cornerNavUp');
  var cornerNavRightElement = document.querySelector('#cornerNavRight');
  var cornerNavLeftElement = document.querySelector('#cornerNavLeft');
  var cornerNavDownElement = document.querySelector('#cornerNavDown');
  var customInfoModalElement = document.querySelector('#custom-info-modal');
  var customInfoDialogElement = customInfoModalElement.querySelector('.custom-info-dialog');
  var customInfoCloseElement = customInfoModalElement.querySelector('.custom-info-close');
  var customInfoImageElement = customInfoModalElement.querySelector('.custom-info-image');
  var customInfoTitleElement = customInfoModalElement.querySelector('#custom-info-title');
  var customInfoTextElement = customInfoModalElement.querySelector('.custom-info-text');
  var customInfoSpecsElement = customInfoModalElement.querySelector('.custom-info-specs');
  var customInfoTriggerElement = null;

  // Detect desktop or mobile mode.
  if (window.matchMedia) {
    var setMode = function() {
      if (mql.matches) {
        document.body.classList.remove('desktop');
        document.body.classList.add('mobile');
      } else {
        document.body.classList.remove('mobile');
        document.body.classList.add('desktop');
      }
    };
    var mql = matchMedia("(max-width: 500px), (max-height: 500px)");
    setMode();
    mql.addListener(setMode);
  } else {
    document.body.classList.add('desktop');
  }

  // Detect whether we are on a touch device.
  document.body.classList.add('no-touch');
  window.addEventListener('touchstart', function() {
    document.body.classList.remove('no-touch');
    document.body.classList.add('touch');
  });

  // Use tooltip fallback mode on IE < 11.
  if (bowser.msie && parseFloat(bowser.version) < 11) {
    document.body.classList.add('tooltip-fallback');
  }

  // Viewer options.
  var viewerOpts = {
    controls: {
      mouseViewMode: data.settings.mouseViewMode
    }
  };

  // Initialize viewer.
  var viewer = new Marzipano.Viewer(panoElement, viewerOpts);

  // Create scenes.
  var scenes = data.scenes.map(function(data) {
    var urlPrefix = "tiles";
    var source = Marzipano.ImageUrlSource.fromString(
      urlPrefix + "/" + data.id + "/{z}/{f}/{y}/{x}.jpg",
      { cubeMapPreviewUrl: urlPrefix + "/" + data.id + "/preview.jpg" });
    var geometry = new Marzipano.CubeGeometry(data.levels);

    var limiter = Marzipano.RectilinearView.limit.traditional(data.faceSize, 100*Math.PI/180, 120*Math.PI/180);
    var view = new Marzipano.RectilinearView(data.initialViewParameters, limiter);

    var scene = viewer.createScene({
      source: source,
      geometry: geometry,
      view: view,
      pinFirstLevel: true
    });
    // Create link hotspots.
    data.linkHotspots.forEach(function(hotspot) {
      var element = createLinkHotspotElement(hotspot);
      scene.hotspotContainer().createHotspot(element, { yaw: hotspot.yaw, pitch: hotspot.pitch });
    });

    // Create info hotspots.
    data.infoHotspots.forEach(function(hotspot) {
      var element = createInfoHotspotElement(hotspot);
      scene.hotspotContainer().createHotspot(element, { yaw: hotspot.yaw, pitch: hotspot.pitch });
    });

    return {
      data: data,
      scene: scene,
      view: view
    };
  });
  var floatingSceneElements = [];
  var idleSweepTimer = null;
  var resumeSweepTimer = null;
  var idleSweepDisabled = false;
  var activeScene = null;
  var sceneTransitionLocked = false;
  var sceneTransitionTimer = null;

  data.scenes.forEach(function(sceneData) {
    var item = document.createElement('li');
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'floating-scene';
    button.setAttribute('data-id', sceneData.id);
    button.textContent = capitalize(sceneData.name);
    button.addEventListener('click', function() {
      switchScene(findSceneById(sceneData.id));
      collapseFloatingSceneNav();
    });
    item.appendChild(button);
    floatingSceneListElement.appendChild(item);
    floatingSceneElements.push(button);
  });

  floatingSceneNavToggleElement.addEventListener('click', function() {
    var expanded = floatingSceneNavElement.classList.toggle('expanded');
    floatingSceneNavToggleElement.setAttribute('aria-label', expanded ? 'Replier le menu des pièces' : 'Déplier le menu des pièces');
    floatingSceneNavToggleElement.setAttribute('title', expanded ? 'Replier le menu des pièces' : 'Déplier le menu des pièces');
  });

  // Set up fullscreen mode, if supported.
  if (screenfull.enabled && data.settings.fullscreenButton) {
    document.body.classList.add('fullscreen-enabled');
    fullscreenToggleElement.addEventListener('click', function() {
      screenfull.toggle();
    });
    screenfull.on('change', function() {
      if (screenfull.isFullscreen) {
        fullscreenToggleElement.classList.add('enabled');
      } else {
        fullscreenToggleElement.classList.remove('enabled');
      }
    });
  } else {
    document.body.classList.add('fullscreen-disabled');
  }

  // DOM elements for view controls.
  var viewInElement = document.querySelector('#viewIn');
  var viewOutElement = document.querySelector('#viewOut');

  // Dynamic parameters for controls.
  var velocity = 0.7;
  var friction = 3;

  // Associate view controls with elements.
  var controls = viewer.controls();
  controls.registerMethod('inElement',    new Marzipano.ElementPressControlMethod(viewInElement,  'zoom', -velocity, friction), true);
  controls.registerMethod('outElement',   new Marzipano.ElementPressControlMethod(viewOutElement, 'zoom',  velocity, friction), true);

  function navigationMovement(axis, direction) {
    var lastElapsed = 0;
    return function() {
      return function(parameters, elapsed) {
        var delta = Math.max(0, elapsed - lastElapsed) / 1000;
        lastElapsed = elapsed;
        var speed = 0.28;
        if (axis === 'yaw') {
          parameters.yaw += direction * speed * delta;
        } else {
          parameters.pitch += direction * speed * delta;
        }
        return parameters;
      };
    };
  }

  function startCornerNavigation(axis, direction) {
    viewer.startMovement(navigationMovement(axis, direction));
  }

  function stopCornerNavigation() {
    viewer.stopMovement();
    if (idleSweepDisabled) {
      scheduleResumeSweep();
    } else {
      resetIdleSweepTimer();
    }
  }

  function bindCornerNavigation(element, axis, direction) {
    element.addEventListener('mousedown', function(event) {
      event.preventDefault();
      startCornerNavigation(axis, direction);
    });
    document.addEventListener('mouseup', stopCornerNavigation);
    element.addEventListener('mouseleave', function(event) {
      if (event.buttons === 0) {
        stopCornerNavigation();
      }
    });
    element.addEventListener('touchstart', function(event) {
      event.preventDefault();
      startCornerNavigation(axis, direction);
    });
    element.addEventListener('touchend', stopCornerNavigation);
    element.addEventListener('touchcancel', stopCornerNavigation);
  }

  bindCornerNavigation(cornerNavUpElement, 'pitch', 1);
  bindCornerNavigation(cornerNavRightElement, 'yaw', 1);
  bindCornerNavigation(cornerNavLeftElement, 'yaw', -1);
  bindCornerNavigation(cornerNavDownElement, 'pitch', -1);

  function sanitize(s) {
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;');
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function switchScene(scene) {
    if (sceneTransitionLocked || activeScene === scene) {
      return;
    }

    if (!activeScene) {
      scene.view.setParameters(scene.data.initialViewParameters);
      scene.scene.switchTo();
      activeScene = scene;
      updateSceneName(scene);
      updateSceneList(scene);
      resetIdleSweepTimer();
      return;
    }

    sceneTransitionLocked = true;
    document.body.classList.add('scene-transition-lock');
    panoElement.classList.add('scene-transitioning');

    window.clearTimeout(sceneTransitionTimer);
    sceneTransitionTimer = window.setTimeout(function() {
      scene.view.setParameters(scene.data.initialViewParameters);
      scene.scene.switchTo();
      activeScene = scene;
      updateSceneName(scene);
      updateSceneList(scene);
      resetIdleSweepTimer();
      panoElement.classList.remove('scene-transitioning');

      sceneTransitionTimer = window.setTimeout(function() {
        sceneTransitionLocked = false;
        document.body.classList.remove('scene-transition-lock');
      }, 500);
    }, 180);
  }

  function updateSceneName(scene) {
    sceneNameElement.innerHTML = sanitize(capitalize(scene.data.name));
  }

  function sweepMovement() {
    var startYaw = null;
    return function(parameters, elapsed) {
      if (startYaw === null) {
        startYaw = parameters.yaw;
      }
      parameters.yaw = startYaw + Math.sin(elapsed / 1000 * 0.08) * 0.35;
      return parameters;
    };
  }

  function startIdleSweep() {
    if (idleSweepDisabled) {
      return;
    }
    viewer.startMovement(sweepMovement);
  }

  function resetIdleSweepTimer() {
    if (idleSweepDisabled) {
      return;
    }
    window.clearTimeout(idleSweepTimer);
    viewer.stopMovement();
    idleSweepTimer = window.setTimeout(startIdleSweep, 5000);
  }

  function disableIdleSweep(stopMovement) {
    idleSweepDisabled = true;
    window.clearTimeout(idleSweepTimer);
    if (stopMovement) {
      viewer.stopMovement();
    }
  }

  function scheduleResumeSweep() {
    window.clearTimeout(resumeSweepTimer);
    resumeSweepTimer = window.setTimeout(function() {
      idleSweepDisabled = false;
      resumeSweepTimer = null;
      startIdleSweep();
    }, 5000);
  }

  function isPhysicalNavigationKey(event) {
    var code = event.code;
    return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight';
  }

  var idleSweepEvents = [ 'mousemove', 'mousedown', 'wheel', 'keydown', 'touchstart', 'touchmove' ];
  idleSweepEvents.forEach(function(eventName) {
    document.addEventListener(eventName, function(event) {
      if (eventName === 'mousedown') {
        var cornerTarget = event.target && event.target.closest && event.target.closest('.corner-nav');
        if (cornerTarget) {
          window.clearTimeout(resumeSweepTimer);
          disableIdleSweep(false);
        } else {
          disableIdleSweep(true);
          scheduleResumeSweep();
        }
        return;
      }
      if (eventName === 'keydown' && isPhysicalNavigationKey(event)) {
        disableIdleSweep(true);
        scheduleResumeSweep();
        return;
      }
      if (event.target && event.target.closest && event.target.closest('.corner-nav')) {
        return;
      }
      if (idleSweepDisabled) {
        scheduleResumeSweep();
        return;
      }
      resetIdleSweepTimer();
    });
  });

  function updateSceneList(scene) {
    for (var j = 0; j < floatingSceneElements.length; j++) {
      var floatingEl = floatingSceneElements[j];
      if (floatingEl.getAttribute('data-id') === scene.data.id) {
        floatingEl.classList.add('current');
        floatingEl.setAttribute('aria-current', 'page');
        floatingEl.parentNode.classList.add('current-item');
        var itemRect = floatingEl.parentNode.getBoundingClientRect();
        var listRect = floatingSceneListElement.getBoundingClientRect();
        var targetTop = floatingSceneListElement.scrollTop +
          itemRect.top - listRect.top -
          (floatingSceneListElement.clientHeight - itemRect.height) / 2;
        if (floatingSceneListElement.scrollTo) {
          floatingSceneListElement.scrollTo({ top: targetTop, behavior: 'smooth' });
        } else {
          floatingSceneListElement.scrollTop = targetTop;
        }
      } else {
        floatingEl.classList.remove('current');
        floatingEl.removeAttribute('aria-current');
        floatingEl.parentNode.classList.remove('current-item');
      }

    }
  }

  function collapseFloatingSceneNav() {
    floatingSceneNavElement.classList.remove('expanded');
    floatingSceneNavToggleElement.setAttribute('aria-label', 'Déplier le menu des pièces');
    floatingSceneNavToggleElement.setAttribute('title', 'Déplier le menu des pièces');
  }

  function createLinkHotspotElement(hotspot) {

    // Create wrapper element to hold icon and tooltip.
    var wrapper = document.createElement('div');
    wrapper.classList.add('hotspot');
    wrapper.classList.add('link-hotspot');
    wrapper.classList.add('link-hotspot-navigation');

    var targetSceneData = findSceneDataById(hotspot.target);
    wrapper.title = 'Naviguer vers ' + targetSceneData.name;

    // Create image element.
    var icon = document.createElement('img');
    icon.src = 'img/link.png';
    icon.classList.add('link-hotspot-icon');

    // Set rotation transform.
    var transformProperties = [ '-ms-transform', '-webkit-transform', 'transform' ];
    for (var i = 0; i < transformProperties.length; i++) {
      var property = transformProperties[i];
      icon.style[property] = 'rotate(' + hotspot.rotation + 'rad)';
    }

    // Add click event handler.
    wrapper.addEventListener('click', function() {
      switchScene(findSceneById(hotspot.target));
    });

    // Prevent touch and scroll events from reaching the parent element.
    // This prevents the view control logic from interfering with the hotspot.
    stopTouchAndScrollEventPropagation(wrapper);

    // Create tooltip element.
    var tooltip = document.createElement('div');
    tooltip.classList.add('hotspot-tooltip');
    tooltip.classList.add('link-hotspot-tooltip');
    tooltip.innerHTML = capitalize(targetSceneData.name);

    wrapper.appendChild(icon);
    wrapper.appendChild(tooltip);

    return wrapper;
  }

  function createInfoHotspotElement(hotspot) {

    // Create wrapper element to hold the info icon.
    var wrapper = document.createElement('div');
    wrapper.classList.add('hotspot');
    wrapper.classList.add('info-hotspot');
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'button');
    wrapper.setAttribute('aria-label', 'Informations : ' + hotspot.title);

    // Create hotspot header.
    var header = document.createElement('div');
    header.classList.add('info-hotspot-header');

    // Create image element.
    var iconWrapper = document.createElement('div');
    iconWrapper.classList.add('info-hotspot-icon-wrapper');
    var icon = document.createElement('img');
    icon.src = 'img/info.png';
    icon.classList.add('info-hotspot-icon');
    iconWrapper.appendChild(icon);

    header.appendChild(iconWrapper);
    wrapper.appendChild(header);

    var open = function() {
      openCustomInfoModal(hotspot, wrapper);
    };

    header.addEventListener('click', open);
    wrapper.addEventListener('keydown', function(event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });

    // Prevent touch and scroll events from reaching the parent element.
    // This prevents the view control logic from interfering with the hotspot.
    stopTouchAndScrollEventPropagation(wrapper);

    return wrapper;
  }

  function openCustomInfoModal(hotspot, triggerElement) {
    customInfoTriggerElement = triggerElement;
    customInfoTitleElement.textContent = hotspot.title;
    customInfoTextElement.textContent = hotspot.text;
    customInfoSpecsElement.innerHTML = '';

    if (hotspot.image) {
      customInfoImageElement.src = hotspot.image;
      customInfoImageElement.alt = hotspot.title;
      customInfoImageElement.hidden = false;
    } else {
      customInfoImageElement.removeAttribute('src');
      customInfoImageElement.alt = '';
      customInfoImageElement.hidden = true;
    }

    if (hotspot.specs && hotspot.specs.length) {
      hotspot.specs.forEach(function(spec) {
        var item = document.createElement('li');
        item.textContent = spec;
        customInfoSpecsElement.appendChild(item);
      });
    }

    customInfoModalElement.classList.add('visible');
    customInfoModalElement.setAttribute('aria-hidden', 'false');
    customInfoCloseElement.focus();
  }

  function closeCustomInfoModal() {
    customInfoModalElement.classList.remove('visible');
    customInfoModalElement.setAttribute('aria-hidden', 'true');
    if (customInfoTriggerElement) {
      customInfoTriggerElement.focus();
    }
  }

  customInfoCloseElement.addEventListener('click', closeCustomInfoModal);
  customInfoModalElement.addEventListener('click', function(event) {
    if (event.target === customInfoModalElement) {
      closeCustomInfoModal();
    }
  });
  document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape' && customInfoModalElement.classList.contains('visible')) {
      closeCustomInfoModal();
    }
  });

  // Prevent touch and scroll events from reaching the parent element.
  function stopTouchAndScrollEventPropagation(element, eventList) {
    var eventList = [ 'touchstart', 'touchmove', 'touchend', 'touchcancel',
                      'wheel', 'mousewheel' ];
    for (var i = 0; i < eventList.length; i++) {
      element.addEventListener(eventList[i], function(event) {
        event.stopPropagation();
      });
    }
  }

  function findSceneById(id) {
    for (var i = 0; i < scenes.length; i++) {
      if (scenes[i].data.id === id) {
        return scenes[i];
      }
    }
    return null;
  }

  function findSceneDataById(id) {
    for (var i = 0; i < data.scenes.length; i++) {
      if (data.scenes[i].id === id) {
        return data.scenes[i];
      }
    }
    return null;
  }

  // Display the initial scene.
  switchScene(scenes[0]);

})();
