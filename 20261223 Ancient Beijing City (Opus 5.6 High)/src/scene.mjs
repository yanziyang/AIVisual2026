// Everything that is placed by hand. Picture coordinates are 1920 x 1080, measured from the top left.
export const scene = {
  exposure: .60,
  camera: { horizon: 566, focal: 1650, height: 4.6 },
  palace: { file: 'palace.png', pieces: [{ file: 'palace-detail-1.png', x: 0, y: 296, w: 768, h: 432, r: 7, ground: true }, { file: 'palace-detail-2.png', x: 576, y: 296, w: 768, h: 432, r: 7, ground: true },
    { file: 'palace-detail-3.png', x: 1152, y: 296, w: 768, h: 432, r: 7, ground: true }, { file: 'palace-detail-4.png', x: 576, y: 648, w: 768, h: 432, r: 12 }], step: 13, erase: [[1165, 757, 1420, 872, 13, 17], [1400, 862, 1690, 992, 15, 21], [1670, 982, 1935, 1097, 17, 25], [1816, 648, 1838, 650, 8, 11]], eaveSky: 126, eaves: [[570, 425, 650, 522], [1070, 380, 1172, 440], [1140, 425, 1250, 522]], roofline: [[0, 545], [55, 497], [75, 492], [245, 497], [275, 530], [322, 530], [348, 536], [390, 517], [570, 517], [574, 474], [606, 476], [640, 425], [700, 385], [765, 345], [1030, 345], [1090, 385], [1180, 430], [1212, 478], [1216, 517], [1370, 517], [1400, 535], [1445, 535], [1472, 498], [1590, 498], [1680, 545], [1860, 535], [1920, 512]] },
  // at: base x, base y, width, height reached; how: seed, lean, density, rise speed in px/s
  smoke: [
    { at: [452, 545, 150, 560], how: [1.3, .58, 1.0, 19] },
    { at: [1372, 545, 118, 480], how: [4.1, .74, .98, 16] },
    { at: [292, 545, 62, 330], how: [7.7, .92, .92, 12] },
    { at: [1700, 555, 74, 350], how: [2.9, .82, .92, 13] },
  ],
  crows: [
    { n: 34, size: [11, 20], launch: [.35, 1.9], perch: r => [650 + r() * 520, 0], roof: true, goal: [1130, 215], spread: 420, speed: 8.5 },
    { n: 14, size: [12, 24], launch: [1.6, 3.6], perch: r => [1500 + r() * 200, 0], roof: true, goal: [1420, 260], spread: 360, speed: 8 },
    { n: 9, size: [26, 44], launch: [.1, 1.2], perch: r => [60 + r() * 420, 600 + r() * 60], goal: [820, 170], spread: 460, speed: 6.5 },
    { n: 4, size: [54, 84], launch: [0, 0], flying: true, perch: r => [-320 - r() * 480, 330 + r() * 160], goal: [2500, 120], spread: 260, speed: 4.6 },
  ],
  snow: { count: 90000, close: 420, depth: [5, 80] },
  figure: {
    at: [946, 1004], height: 226, depth: 13.5, tint: [.62, .54, .47],
    shadows: [[968, 1006, 92, 13], [948, 1005, 46, 8]],
    body: { file: 'emperor-still.png', w: 512, h: 768, waist: 352, hem: 722, floor: 738, feet: [250, 730], tall: 696, crown: { x: 251, y: 67 } },
    panel: { file: 'emperor-wind.png', w: 512, h: 768, cut: [[212, 350], [324, 350], [352, 402], [420, 434], [512, 494], [512, 520], [452, 584], [424, 572], [384, 604], [330, 640], [262, 668], [246, 610], [232, 540], [216, 460]], inner: [[214, 372], [218, 480], [240, 570], [266, 660]], outer: [[322, 372], [350, 405], [420, 438], [500, 500]], hemLine: [[266, 660], [330, 632], [395, 585], [430, 566], [455, 576], [500, 500]] },
  },
};
