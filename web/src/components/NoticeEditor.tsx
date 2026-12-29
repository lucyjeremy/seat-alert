import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useKeyboardInset } from '../lib/useKeyboardInset'

type NoticeEditorProps = {
  initialHtml: string
  onChange: (html: string, isEmpty: boolean) => void
}

// 공지를 꾸며 쓰는 칸. 여기서 만든 HTML이 그대로 저장된다.
export function NoticeEditor({ initialHtml, onChange }: NoticeEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, link: { openOnClick: false } })],
    content: initialHtml,
    editorProps: { attributes: { class: 'notice-body min-h-40 p-4 outline-none', 'aria-label': '공지 내용', role: 'textbox' } },
    onUpdate: ({ editor }) => onChange(editor.getHTML(), editor.isEmpty),
  })

  return (
    <div className="rounded-xl bg-[#f5f5f7] focus-within:ring-2 focus-within:ring-[#1d1d1f]">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const keyboardInset = useKeyboardInset()
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      isFocused: editor.isFocused,
      bold: editor.isActive('bold'),
      heading: editor.isActive('heading', { level: 2 }),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      link: editor.isActive('link'),
    }),
  })
  // 폰에서 글을 쓰는 동안에는 도구를 키보드 바로 위에 붙인다. 위에 두면 긴 글을 쓸 때 화면 밖으로 밀려난다.
  const isAboveKeyboard = state.isFocused && keyboardInset > 100

  function changeLink() {
    if (state.link) {
      editor.chain().focus().unsetLink().run()
      return
    }
    const href = window.prompt('어디로 가는 링크인가요? https://로 시작하는 주소를 적어주세요.')
    if (href && /^https?:\/\//i.test(href)) editor.chain().focus().setLink({ href }).run()
  }

  const tools = [
    { label: '제목', isOn: state.heading, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: '굵게', isOn: state.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: '목록', isOn: state.bulletList, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: '번호', isOn: state.orderedList, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: '링크', isOn: state.link, run: changeLink },
  ]

  return (
    <div
      role="toolbar"
      aria-label="꾸미기"
      style={isAboveKeyboard ? { bottom: keyboardInset } : undefined}
      className={`flex gap-1 overflow-x-auto border-[#e8e8ed] p-2 ${
        isAboveKeyboard ? 'fixed inset-x-0 z-10 border-t bg-white' : 'border-b'
      }`}
    >
      {tools.map((tool) => (
        <button
          key={tool.label}
          type="button"
          aria-pressed={tool.isOn}
          // 누를 때 글 쓰는 칸에서 벗어나면 키보드가 내려간다.
          onMouseDown={(event) => event.preventDefault()}
          onClick={tool.run}
          className={`h-10 shrink-0 cursor-pointer rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] ${
            tool.isOn ? 'bg-[#1d1d1f] text-white' : ''
          }`}
        >
          {tool.label}
        </button>
      ))}
    </div>
  )
}
