import { useRef } from 'react'
import { useScrollHintRepel } from '../../hooks/useScrollHintRepel'
import { introContent } from '../../../../content'
import './IntroScrollHint.css'

export function IntroScrollHint() {
  const hintRef = useRef<HTMLParagraphElement>(null)
  useScrollHintRepel(hintRef)

  return (
    <p ref={hintRef} className="intro-scroll-hint">
      {introContent.scrollHint.words.map((word, index) => (
        <span key={`${index}-${word}`} className="intro-scroll-hint__word">
          {word}
        </span>
      ))}
    </p>
  )
}
