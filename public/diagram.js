// Runs only inside the sandboxed preview frame. No parent DOM or native bridge access.
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  htmlLabels: false,
  maxTextSize: 12000,
  maxEdges: 300,
  flowchart: { htmlLabels: false },
})
const drawing = document.querySelector('.mermaid')
const source = drawing.textContent
mermaid
  .render('plot', source)
  .then(({ svg }) => {
    drawing.innerHTML = svg
  })
  .catch(() => {
    drawing.textContent = source
  })
