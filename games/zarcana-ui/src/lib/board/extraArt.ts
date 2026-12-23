// The Gateway's and the Doppelganger's art, which the tarot does not have: a parchment card with
// an emblem, an arch or two faces, drawn at the tarot art's size (400 by 686) so the shared card
// drawing crops and names it as it does the rest.
const WIDTH = 400
const HEIGHT = 686

function emblem(gateway: boolean): string {
    return gateway
        ? '<path d="M-30 35V-5A30 30 0 0 1 30-5V35"/>' +
              '<path d="M-18 35V0A18 18 0 0 1 18 0V35" stroke="#7a5a2a"/>' +
              '<path d="M-40 35H40"/>'
        : '<circle cx="-16" cy="-6" r="16"/>' +
              '<circle cx="16" cy="-6" r="16" stroke="#7a5a2a"/>' +
              '<path d="M-34 34Q-16 14 2 34M-2 34Q16 14 34 34"/>'
}

function artOf(gateway: boolean): string {
    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
        `<rect width="${WIDTH}" height="${HEIGHT}" fill="#efe3c4"/>` +
        `<rect x="22" y="22" width="${WIDTH - 44}" height="${HEIGHT - 44}" rx="10" ` +
        'fill="none" stroke="#7a5a2a" stroke-width="4"/>' +
        `<g transform="translate(${WIDTH / 2} ${HEIGHT * 0.42}) scale(3)" fill="none" ` +
        'stroke="#3b2b1a" stroke-width="3" stroke-linecap="round">' +
        emblem(gateway) +
        '</g></svg>'
    return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const GATEWAY_ART = artOf(true)
const DOPPELGANGER_ART = artOf(false)

export function extraArtUrl(gateway: boolean): string {
    return gateway ? GATEWAY_ART : DOPPELGANGER_ART
}
