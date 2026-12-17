const viewer = document.querySelector('#photo')
const photo = viewer.querySelector('img')
const title = viewer.querySelector('h3')

for (const button of document.querySelectorAll('.print')) {
  button.addEventListener('click', () => {
    const thumbnail = button.querySelector('img')
    photo.src = thumbnail.src
    photo.alt = thumbnail.alt
    photo.className = thumbnail.className
    title.textContent = button.querySelector('span').textContent
    const original = button.querySelector('.original')
    viewer.querySelector('.original')?.remove()
    if (original) photo.after(original.cloneNode(true))
    // Safari doesn't focus clicked buttons. Give the dialog a return target.
    button.focus({ preventScroll: true })
    viewer.showModal()
  })
}

viewer.querySelector('button').addEventListener('click', () => viewer.close())

const track = document.querySelector('.slides')
const slides = [...track.children]
const counter = document.querySelector('.controls span')
let current = 0

function updateCounter() {
  counter.textContent = `${current + 1} / ${slides.length}`
}

updateCounter()

function moveBy(step) {
  current = (current + step + slides.length) % slides.length
  track.scrollLeft = current * track.clientWidth
}

track.addEventListener('scroll', () => {
  current = Math.round(track.scrollLeft / track.clientWidth)
  updateCounter()
})
document.querySelector('.controls button:first-child').addEventListener('click', () => moveBy(-1))
document.querySelector('.controls button:last-child').addEventListener('click', () => moveBy(1))
track.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
  event.preventDefault()
  moveBy(event.key === 'ArrowRight' ? 1 : -1)
  slides[current].focus({ preventScroll: true })
})
