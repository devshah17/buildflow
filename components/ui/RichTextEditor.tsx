'use client';

import CodeOutlined from '@mui/icons-material/CodeOutlined';
import FormatBoldOutlined from '@mui/icons-material/FormatBoldOutlined';
import FormatItalicOutlined from '@mui/icons-material/FormatItalicOutlined';
import FormatListBulletedOutlined from '@mui/icons-material/FormatListBulletedOutlined';
import FormatListNumberedOutlined from '@mui/icons-material/FormatListNumberedOutlined';
import FormatQuoteOutlined from '@mui/icons-material/FormatQuoteOutlined';
import FormatStrikethroughOutlined from '@mui/icons-material/FormatStrikethroughOutlined';
import TitleOutlined from '@mui/icons-material/TitleOutlined';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect } from 'react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
}

/**
 * Rich-text TipTap editor used for issue descriptions, acceptance criteria, and comments.
 */
export function RichTextEditor({
  value,
  onChange,
  minHeight = 140,
  disabled = false,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || '',
    editable: !disabled,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => {
      onChange(current.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <Box
        sx={{
          minHeight,
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.5,
          p: 1.5,
          bgcolor: 'background.paper',
        }}
      />
    );
  }

  return (
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: '16px',
        overflow: 'hidden',
        bgcolor: 'background.paper',
        '& .ProseMirror': {
          minHeight,
          px: 1.5,
          py: 1.25,
          outline: 'none',
          fontSize: '0.9rem',
          lineHeight: 1.6,
          '& p': { mt: 0, mb: 1 },
          '& p:last-child': { mb: 0 },
          '& ul, & ol': { pl: 2.5, mb: 1 },
          '& blockquote': {
            borderLeft: '3px solid',
            borderColor: 'primary.main',
            pl: 1.5,
            ml: 0,
            color: 'text.secondary',
          },
          '& pre': {
            bgcolor: 'action.hover',
            p: 1,
            borderRadius: 1,
            overflowX: 'auto',
            fontFamily: 'monospace',
          },
          '& code': {
            bgcolor: 'action.hover',
            px: 0.5,
            borderRadius: 0.5,
            fontFamily: 'monospace',
            fontSize: '0.85em',
          },
        },
      }}
    >
      <Stack
        direction="row"
        spacing={0.25}
        sx={{
          px: 1,
          py: 0.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'action.hover',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <Tooltip title="Bold">
          <IconButton
            size="small"
            color={editor.isActive('bold') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleBold().run()}
            disabled={disabled}
            aria-label="Bold"
          >
            <FormatBoldOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Italic">
          <IconButton
            size="small"
            color={editor.isActive('italic') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            disabled={disabled}
            aria-label="Italic"
          >
            <FormatItalicOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Strikethrough">
          <IconButton
            size="small"
            color={editor.isActive('strike') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            disabled={disabled}
            aria-label="Strikethrough"
          >
            <FormatStrikethroughOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Heading">
          <IconButton
            size="small"
            color={editor.isActive('heading', { level: 3 }) ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            disabled={disabled}
            aria-label="Heading"
          >
            <TitleOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
        <Tooltip title="Bullet list">
          <IconButton
            size="small"
            color={editor.isActive('bulletList') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            disabled={disabled}
            aria-label="Bullet list"
          >
            <FormatListBulletedOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Numbered list">
          <IconButton
            size="small"
            color={editor.isActive('orderedList') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            disabled={disabled}
            aria-label="Numbered list"
          >
            <FormatListNumberedOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Blockquote">
          <IconButton
            size="small"
            color={editor.isActive('blockquote') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            disabled={disabled}
            aria-label="Blockquote"
          >
            <FormatQuoteOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Code block">
          <IconButton
            size="small"
            color={editor.isActive('codeBlock') ? 'primary' : 'default'}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            disabled={disabled}
            aria-label="Code block"
          >
            <CodeOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      <EditorContent editor={editor} />
    </Box>
  );
}

/**
 * Renders server-sanitized rich-text HTML cleanly inside detail cards and comment threads.
 */
export function RichTextContent({
  html,
  emptyText = 'No content provided.',
}: {
  html?: string | null;
  emptyText?: string;
}) {
  const trimmed = (html ?? '').replace(/<p>\s*<\/p>/g, '').trim();
  if (!trimmed) {
    return (
      <Box sx={{ color: 'text.secondary', fontSize: '0.875rem', fontStyle: 'italic' }}>
        {emptyText}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        fontSize: '0.9rem',
        lineHeight: 1.6,
        wordBreak: 'break-word',
        '& p': { mt: 0, mb: 1 },
        '& p:last-child': { mb: 0 },
        '& ul, & ol': { pl: 2.5, mb: 1 },
        '& blockquote': {
          borderLeft: '3px solid',
          borderColor: 'primary.main',
          pl: 1.5,
          ml: 0,
          color: 'text.secondary',
        },
        '& pre': {
          bgcolor: 'action.hover',
          p: 1,
          borderRadius: 1,
          overflowX: 'auto',
          fontFamily: 'monospace',
        },
        '& code': {
          bgcolor: 'action.hover',
          px: 0.5,
          borderRadius: 0.5,
          fontFamily: 'monospace',
          fontSize: '0.85em',
        },
      }}
      dangerouslySetInnerHTML={{ __html: trimmed }}
    />
  );
}
