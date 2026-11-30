const videos = Array.from({ length: 10 }, (_, index) => {
    const path = `Videos/Video${index + 1}`;
    return [`${path}.mp4`, `${path}.webp`];
}).flat();

module.exports = new Set([
    'index.html', 'styles.css', 'script.js', 'logo.webp',
    'No.1 Award.webp', 'Hub image.webp', 'Brocamp overview.webp',
    'favicon.ico', 'favicon.svg', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png',
    'laurel_left.webp', 'laurel_right.webp',
    ...videos
]);
