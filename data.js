var APP_DATA = {
  "scenes": [
    {
      "id": "0-cuisine",
      "name": "cuisine",
      "levels": [
        {
          "tileSize": 256,
          "size": 256,
          "fallbackOnly": true
        },
        {
          "tileSize": 512,
          "size": 512
        },
        {
          "tileSize": 512,
          "size": 1024
        },
        {
          "tileSize": 512,
          "size": 2048
        },
        {
          "tileSize": 512,
          "size": 4096
        }
      ],
      "faceSize": 2976,
      "initialViewParameters": {
        "yaw": -1.574556217036708,
        "pitch": 0.061946897394729916,
        "fov": 1.5707963267948966
      },
      "linkHotspots": [
        {
          "yaw": 2.116523677557681,
          "pitch": -0.06090533571422263,
          "rotation": 1.5707963267948966,
          "target": "2-couloir"
        }
      ],
      "infoHotspots": []
    },
    {
      "id": "1-salle",
      "name": "salle",
      "levels": [
        {
          "tileSize": 256,
          "size": 256,
          "fallbackOnly": true
        },
        {
          "tileSize": 512,
          "size": 512
        },
        {
          "tileSize": 512,
          "size": 1024
        },
        {
          "tileSize": 512,
          "size": 2048
        },
        {
          "tileSize": 512,
          "size": 4096
        }
      ],
      "faceSize": 2976,
      "initialViewParameters": {
        "yaw": -0.04056251121427046,
        "pitch": 0.033968407351922636,
        "fov": 1.5707963267948966
      },
      "linkHotspots": [
        {
          "yaw": -0.5429635131633042,
          "pitch": -0.25150249457702145,
          "rotation": 4.71238898038469,
          "target": "2-couloir"
        }
      ],
      "infoHotspots": []
    },
    {
      "id": "2-couloir",
      "name": "couloir",
      "levels": [
        {
          "tileSize": 256,
          "size": 256,
          "fallbackOnly": true
        },
        {
          "tileSize": 512,
          "size": 512
        },
        {
          "tileSize": 512,
          "size": 1024
        },
        {
          "tileSize": 512,
          "size": 2048
        },
        {
          "tileSize": 512,
          "size": 4096
        }
      ],
      "faceSize": 2976,
      "initialViewParameters": {
        "yaw": -0.05097338343480651,
        "pitch": 0.10619468124810183,
        "fov": 1.5707963267948966
      },
      "linkHotspots": [
        {
          "yaw": 2.561177708596893,
          "pitch": 0.10377360558803161,
          "rotation": 17.27875959474387,
          "target": "0-cuisine"
        },
        {
          "yaw": -3.0389393382851217,
          "pitch": 0.10361392848308526,
          "rotation": 1.5707963267948966,
          "target": "1-salle"
        }
      ],
      "infoHotspots": []
    }
  ],
  "name": "Project Title",
  "settings": {
    "mouseViewMode": "drag",
    "autorotateEnabled": true,
    "fullscreenButton": false,
    "viewControlButtons": true
  }
};
