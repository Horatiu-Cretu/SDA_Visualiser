import { useEffect, useRef } from 'react'
import Editor from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'

interface Props {
  code: string
  onChange: (code: string) => void
  /** linia curent executată (1-based) sau null */
  currentLine: number | null
  onEditorReady: (editor: MonacoEditor.IStandaloneCodeEditor) => void
}

export function CodeEditor({ code, onChange, currentLine, onEditorReady }: Props) {
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null)

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (!decorationsRef.current) {
      decorationsRef.current = editor.createDecorationsCollection()
    }
    if (currentLine === null) {
      decorationsRef.current.set([])
      return
    }
    decorationsRef.current.set([
      {
        range: {
          startLineNumber: currentLine,
          startColumn: 1,
          endLineNumber: currentLine,
          endColumn: 1,
        },
        options: { isWholeLine: true, className: 'exec-line-highlight' },
      },
    ])
    editor.revealLineInCenterIfOutsideViewport(currentLine)
  }, [currentLine])

  return (
    <Editor
      height="100%"
      language="c"
      theme="vs-dark"
      value={code}
      onChange={(v) => onChange(v ?? '')}
      onMount={(editor) => {
        editorRef.current = editor
        onEditorReady(editor)
      }}
      options={{
        fontSize: 13,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 10 },
        renderLineHighlight: 'none',
        fontFamily: 'Consolas, "Cascadia Code", monospace',
      }}
    />
  )
}
