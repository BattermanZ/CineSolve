'use client';

import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Heading from '@tiptap/extension-heading';
import Paragraph from '@tiptap/extension-paragraph';
import HardBreak from '@tiptap/extension-hard-break';
import Link from '@tiptap/extension-link';
import { Paper, Box, IconButton, Divider, Tooltip, ToggleButton, ToggleButtonGroup } from '@mui/material';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import LooksOneIcon from '@mui/icons-material/LooksOne';
import LooksTwoIcon from '@mui/icons-material/LooksTwo';
import SubjectIcon from '@mui/icons-material/Subject';
import LinkIcon from '@mui/icons-material/Link';
import LinkOffIcon from '@mui/icons-material/LinkOff';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        paragraph: false,
        heading: false,
        hardBreak: false,
      }),
      Paragraph.configure({
        HTMLAttributes: {
          class: 'my-paragraph',
        },
      }),
      Heading.configure({
        levels: [1, 2],
      }),
      HardBreak.configure({
        HTMLAttributes: {
          class: 'my-hard-break',
        },
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: 'noreferrer noopener',
          target: '_blank'
        }
      })
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl focus:outline-none',
      },
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (!editor) {
      return;
    }

    const currentHtml = editor.getHTML();
    if (currentHtml !== value) {
      editor.commands.setContent(value || '', false, { preserveWhitespace: true });
    }
  }, [editor, value]);

  if (!editor) {
    return null;
  }

  const MenuButton = ({ 
    onClick, 
    isActive = false, 
    title, 
    children 
  }: { 
    onClick: () => void; 
    isActive?: boolean; 
    title: string; 
    children: React.ReactNode;
  }) => (
    <Tooltip title={title}>
      <IconButton 
        onClick={(e) => {
          e.preventDefault();
          onClick();
        }}
        onMouseDown={(e) => e.preventDefault()}
        sx={{ 
          color: isActive ? 'primary.main' : 'text.secondary',
          '&:hover': {
            backgroundColor: 'action.hover',
          }
        }}
      >
        {children}
      </IconButton>
    </Tooltip>
  );

  const toggleHeading = (level: string) => {
    if (level === 'p') {
      editor.chain().focus().setParagraph().run();
    } else {
      editor.chain().focus().toggleHeading({ level: parseInt(level) as 1 | 2 | 3 | 4 | 5 | 6 }).run();
    }
  };

  const setLink = () => {
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('Enter URL', previousUrl || '');

    if (url === null) {
      return;
    }

    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  const unsetLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
  };

  return (
    <Paper 
      sx={{ 
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box 
        sx={{ 
          display: 'flex',
          gap: 0.5,
          p: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          flexWrap: 'wrap',
          alignItems: 'center'
        }}
      >
        <ToggleButtonGroup
          exclusive
          value={editor.isActive('paragraph') ? 'p' : 
                 editor.isActive('heading', { level: 1 }) ? '1' :
                 editor.isActive('heading', { level: 2 }) ? '2' : null}
          onChange={(_, newValue) => toggleHeading(newValue)}
          size="small"
          sx={{ mr: 1 }}
        >
          <ToggleButton value="p" onMouseDown={(e) => e.preventDefault()}>
            <Tooltip title="Paragraph">
              <SubjectIcon fontSize="small" />
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="1" onMouseDown={(e) => e.preventDefault()}>
            <Tooltip title="Heading 1">
              <LooksOneIcon fontSize="small" />
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="2" onMouseDown={(e) => e.preventDefault()}>
            <Tooltip title="Heading 2">
              <LooksTwoIcon fontSize="small" />
            </Tooltip>
          </ToggleButton>
        </ToggleButtonGroup>

        <Divider orientation="vertical" flexItem />

        <MenuButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive('bold')}
          title="Bold (Ctrl+B)"
        >
          <FormatBoldIcon />
        </MenuButton>
        
        <MenuButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive('italic')}
          title="Italic (Ctrl+I)"
        >
          <FormatItalicIcon />
        </MenuButton>

        <Divider orientation="vertical" flexItem />

        <MenuButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          title="Bullet List"
        >
          <FormatListBulletedIcon />
        </MenuButton>

        <MenuButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          title="Numbered List"
        >
          <FormatListNumberedIcon />
        </MenuButton>

        <Divider orientation="vertical" flexItem />

        <MenuButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive('blockquote')}
          title="Quote"
        >
          <FormatQuoteIcon />
        </MenuButton>

        <Divider orientation="vertical" flexItem />

        <MenuButton
          onClick={setLink}
          isActive={editor.isActive('link')}
          title="Add Link"
        >
          <LinkIcon />
        </MenuButton>

        <MenuButton
          onClick={unsetLink}
          title="Remove Link"
        >
          <LinkOffIcon />
        </MenuButton>

        <Divider orientation="vertical" flexItem />

        <MenuButton
          onClick={() => editor.chain().focus().undo().run()}
          title="Undo (Ctrl+Z)"
        >
          <UndoIcon />
        </MenuButton>

        <MenuButton
          onClick={() => editor.chain().focus().redo().run()}
          title="Redo (Ctrl+Shift+Z)"
        >
          <RedoIcon />
        </MenuButton>
      </Box>

      <Box 
        sx={{ 
          p: 2,
          minHeight: '200px',
          '& .ProseMirror': {
            outline: 'none',
            height: '100%',
            minHeight: '180px',
            '&:focus': {
              outline: 'none',
            },
            '& p': {
              margin: '0 0 0.5em 0',
              lineHeight: '1.5',
            },
            '& h1': {
              fontSize: '1.5rem',
              fontWeight: 600,
              margin: '0.5em 0',
              color: '#1976d2',
            },
            '& h2': {
              fontSize: '1.25rem',
              fontWeight: 500,
              margin: '0.5em 0',
              color: '#2c3e50',
            },
            '& ul, & ol': {
              margin: '0.5em 0',
              padding: '0 0 0 1.5em',
            },
            '& li': {
              margin: '0.2em 0',
            },
            '& blockquote': {
              borderLeft: '3px solid',
              borderColor: 'primary.main',
              margin: '0.5em 0',
              padding: '0.5em 1em',
              color: 'text.secondary',
              backgroundColor: 'action.hover',
            },
          }
        }}
      >
        <EditorContent editor={editor} />
      </Box>
    </Paper>
  );
} 
