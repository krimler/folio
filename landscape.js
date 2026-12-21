// Contour lines follow each ridge, with a valley in the middle.
export function landscape() {
  let svg =
    '<svg viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true"><circle cx="747" cy="104" r="36" fill="#f39a62"/>'
  const colors = [
    '#d6e1dc',
    '#afcbc4',
    '#7baba5',
    '#478683',
    '#1d6062',
    '#11464b',
  ]
  colors.forEach((color, i) => {
    const ridge = (x) =>
      155 +
      i * 23 -
      Math.pow(Math.abs(x - 505) / 500, 1.45) * 115 +
      17 * Math.sin(x / 81 + i * 2) +
      9 * Math.cos(x / 36 + i * 4) +
      4 * Math.cos(x / 14 + i) +
      1.5 * Math.sin(x / 4 + i)
    const line = (d) =>
      Array.from({ length: 126 }, (_, j) => {
        const x = j * 8
        return (
          x +
          ',' +
          (
            ridge(x) +
            d * (1 + 0.22 * Math.sin(x / 55 + i)) +
            0.8 * Math.sin(x * 2 + d)
          ).toFixed(1)
        )
      }).join(' ')
    svg +=
      '<polygon fill="' + color + '" points="0,260 ' + line(0) + ' 1000,260"/>'
    for (let d = 3; d < 92; d += 5)
      svg +=
        '<polyline fill="none" stroke="#f9f4dd" opacity=".25" stroke-width=".85" points="' +
        line(d) +
        '"/>'
  })
  return (
    svg +
    '<path d="M197 60q8 -2 14 5q3 -8 13 -9 M245 41q6 0 9 4q3 -6 10 -6 M246 79q5 -1 8 3q3 -5 9 -6" fill="none" stroke="#344f4c" stroke-width="2" stroke-linecap="round"/></svg>'
  )
}
