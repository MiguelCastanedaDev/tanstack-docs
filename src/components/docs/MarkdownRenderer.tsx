import { useEffect, useRef } from 'react'

export function MarkdownRenderer({ html }: { html: string }) {
  const contentRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const root = contentRef.current
    if (!root) return

    const cleanups: (() => void)[] = []

    root.querySelectorAll('pre').forEach((pre) => {
      const button = document.createElement('button')
      button.className = 'code-copy'
      button.type = 'button'
      button.textContent = 'Copy'
      button.setAttribute('aria-label', 'Copy code to clipboard')
      const copy = async () => {
        const code = pre.querySelector('code')?.innerText ?? pre.innerText
        await navigator.clipboard.writeText(code)
        button.textContent = 'Copied'
        window.setTimeout(() => { button.textContent = 'Copy' }, 1400)
      }
      button.addEventListener('click', copy)
      pre.append(button)
      cleanups.push(() => {
        button.removeEventListener('click', copy)
        button.remove()
      })
    })

    root.querySelectorAll('.doc-tabs').forEach((group) => {
      const panels = Array.from(group.querySelectorAll<HTMLElement>(':scope > .doc-tab-panel'))
      if (!panels.length) return

      const tabList = document.createElement('div')
      tabList.className = 'doc-tab-list'
      tabList.setAttribute('role', 'tablist')
      const buttons = panels.map((panel, index) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'doc-tab-button'
        button.textContent = panel.dataset.title ?? `Example ${index + 1}`
        button.id = `tab-${root.querySelectorAll('.doc-tabs').length}-${index}`
        button.setAttribute('role', 'tab')
        button.setAttribute('aria-selected', String(index === 0))
        button.setAttribute('aria-controls', `${button.id}-panel`)
        panel.id = `${button.id}-panel`
        panel.setAttribute('role', 'tabpanel')
        panel.setAttribute('aria-labelledby', button.id)
        panel.hidden = index !== 0
        const select = () => {
          panels.forEach((candidate, candidateIndex) => {
            candidate.hidden = candidateIndex !== index
            buttons[candidateIndex]?.setAttribute('aria-selected', String(candidateIndex === index))
          })
        }
        button.addEventListener('click', select)
        cleanups.push(() => button.removeEventListener('click', select))
        tabList.append(button)
        return button
      })
      group.prepend(tabList)
      cleanups.push(() => {
        tabList.remove()
        panels.forEach((panel) => {
          panel.hidden = false
          panel.removeAttribute('role')
          panel.removeAttribute('aria-labelledby')
          panel.removeAttribute('id')
        })
      })
    })

    return () => cleanups.forEach((cleanup) => cleanup())
  }, [html])

  return (
    <section
      ref={contentRef}
      className="markdown-body"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}