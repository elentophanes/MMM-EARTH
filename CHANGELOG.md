# Changelog

## 1.1.0 (not released yet)

The first version of this maintained fork. Settings from the original keep working.

### New

- `roundCrop: true` cuts off the black background around the Earth. The circle follows the distance of the satellite. When the moon passes in front of the Earth or behind it, those pictures are shown whole.
- The module says so when NASA has no pictures, instead of loading forever.
- Tests: `npm test`.

### Fixed

- The module got stuck on "Hello, Mother Earth..." when the first request failed. It now logs the reason and tries again.
- Several copies with different modes mixed up their pictures.
- An unknown `mode` stopped the module. It now uses Natural, and says so in the log.
- Pictures without a name or date are skipped.
- One update redrew the module twice.
- README: the default of `rotateInterval` is 10 seconds, not 15. `initialLoadDelay` and `retryDelay` don't delay anything, so they are no longer listed.

### Changed

- Needs Node.js 18 or newer, which every recent MagicMirror has.
- No dependencies: `request` and `moment` are gone, so `npm install` isn't needed.

## 1.0.0 (2017 to 2019)

The original [MMM-EARTH by Mykle1](https://github.com/mykle1/MMM-EARTH).
