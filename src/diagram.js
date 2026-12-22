// Runs only inside the sandboxed preview frame. No parent DOM or native bridge access.
const drawing = document.querySelector('.mermaid')
const source = decodeURIComponent(location.hash.slice(1))
drawing.textContent = source
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  htmlLabels: false,
  maxTextSize: 12000,
  maxEdges: 300,
  flowchart: { htmlLabels: false },
})
mermaid
  .render('plot', source)
  .then(({ svg }) => {
    drawing.innerHTML = svg
  })
  .catch(() => {
    drawing.textContent = source
  })
