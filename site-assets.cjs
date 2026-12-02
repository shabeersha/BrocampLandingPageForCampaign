const videoNames = Array.from({ length: 10 }, (_, index) => `Video${index + 1}`);
const images = [
    'logo.webp', 'No.1 Award.webp', 'Hub image.webp', 'Brocamp overview.webp',
    'favicon.ico', 'favicon.svg', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png',
    'laurel_left.webp', 'laurel_right.webp',
    ...videoNames.map(name => `${name}.webp`)
];

module.exports = new Set([
    'index.html', 'styles/styles.css', 'script.js',
    ...images.map(name => `images/${name}`),
    ...videoNames.map(name => `Videos/${name}.mp4`)
]);
