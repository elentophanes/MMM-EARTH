# MMM-EARTH

A MagicMirror module to display real time pictures of the Earth as it rotates. The sunlit side!

> This is a newly maintained (Since Dec 2026) version of [MMM-EARTH by Mykle1](https://github.com/mykle1/MMM-EARTH). Thank you, Mykle1, for the original idea and module.
>
> New here: the module no longer gets stuck on "Hello, Mother Earth...", several copies can run side by side, and the Earth can be shown without its black background. See the [changelog](CHANGELOG.md).

## How we look - from 1,000,000 miles away!

![The moon passes in front of the Earth](pix/7.gif)

On July 5th, 2016, the moon passed between DSCOVR and the Earth. EPIC snapped these images over a period of about 4 hours. In this set, the far side of the moon, which is never seen from Earth, passes by. The DSCOVR satellite is, at times, 1 million miles away, more than 4 times further away than the moon itself.

## EDIT! On August 21, 2017, MMM-EARTH captured a unique perspective of the Total Solar Eclipse!

* Rather than crowd this README with more pictures, you can simply click the link below to see the result.
* https://forum.magicmirror.builders/topic/4688/today-s-total-solar-eclipse/2

## How you see it

NASA's Earth Polychromatic Imaging Camera (EPIC), aboard NOAA's DSCOVR satellite, provides daily, full disc imagery of the Earth and captures unique perspectives of certain astronomical events, such as lunar transits. (Seen above) EPIC uses a 2048x2048 pixel CCD detector coupled to a 30-cm aperture Cassegrain telescope. The DSCOVR satellite was launched by SpaceX on a Falcon 9 two-stage rocket on February 11, 2015 from Cape Canaveral.


## Hardware
* Works nicely on a Raspberry Pi 3 with default settings (after caching images for a few seconds).
* Works best on a motherboard that is more robust than a Raspberry Pi 3. Results shown above.

## Info

* No API key is necessary but these limits apply.
* 50 requests per IP address per day. One copy of the module uses about 48, and every copy asks for itself. So use a longer `updateInterval` when you have more: `60*60*1000` in both for two copies, `90*60*1000` in all for three.
* If a request fails, the module logs the reason and tries again after 30 seconds, then waits longer each time, up to 1 hour.
* If NASA has no pictures, the module says so and keeps trying. New pictures can take up to an hour to appear. In December 2026 this was the case for `Lunar` mode.
* Needs Node.js 18 or newer.

## Installation

There are no dependencies, so `npm install` isn't needed.

```bash
cd ~/MagicMirror/modules
git clone https://github.com/elentophanes/MMM-EARTH.git
```

### Update

```bash
cd ~/MagicMirror/modules/MMM-EARTH
git pull
```

### Do you have the original version?

Your settings keep working. Switch to this version with:

```bash
cd ~/MagicMirror/modules/MMM-EARTH
git remote set-url origin https://github.com/elentophanes/MMM-EARTH.git
git fetch origin
git switch main
```

Restart MagicMirror after an installation or an update.

## Add to Config.js

    {
        module: "MMM-EARTH",
        position: "bottom_center",
        config: {
            mode: "Natural",
            rotateInterval: 15000,
            MaxWidth: "50%",
            MaxHeight: "50%",
        }
    },

## Config Options

| **Option** | **Default** | **Description** |
| --- | --- | --- |
| `mode` | `Natural` | Natural, Enhanced, Lunar, naturalThumb, enhancedThumb. |
| `updateInterval` | `30*60*1000` | Every 30 minutes = 48. DO NOT exceed 50 per day. |
| `animationSpeed` | `3000` | The speed at which each new image fades in and out. |
| `rotateInterval` | `10*1000` | The time between each new image. (Rotation) |
| `useHeader` | `false` | Must be set to true if you want a header |
| `header` | `"Your Header"` | Add header between the `""` if desired. |
| `MaxWidth` | `"50%"`|  Choose width of image. Should be the same as MaxHeight. |
| `MaxHeight` | `"50%"` | Choose height of image. Should be the same as MaxWidth. |
| `roundCrop` | `false` | `true` cuts off the black background around the Earth, for mirrors with a coloured background. The circle follows the distance of the satellite. Pictures with the moon in them are not cropped, and neither is Lunar mode, because the circle would cut the moon. |

`initialLoadDelay` and `retryDelay` from the original README have no effect. They can stay in your config.

## Show and hide

Other modules can hide and show the Earth with the notifications `HIDE_EARTH` and `SHOW_EARTH`.

## Tests

`npm test` runs the tests. They need no internet, and no MagicMirror.

## Credits

Original module by [Mykle1](https://github.com/mykle1). Maintained since 2026 by [Elentophanes](https://github.com/elentophanes).

This module would not be possible without the unfailing patience, generosity and kindness of:

* **cowboysdude** (Module Developer Extraordinaire & Tutor)
* Consultations and additions by: **Strawberry 3.141** (Super Genius), [fewieden](https://github.com/fewieden) on GitHub
* Code formatting by: **PeterVanco**
* Credit: **NASA's Earth Polychromatic Imaging Camera (EPIC) team**

