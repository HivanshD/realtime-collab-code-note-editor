import * as React from 'react';
import { Group, Card, SegmentedControl, Badge, TextInput, Grid, Avatar, Stack, Title, Select, Button } from '@mantine/core';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';
import { withYjs, YjsEditor, slateNodesToInsertDelta } from '@slate-yjs/core';
import { createEditor, Descendant, Editor, Transforms } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import * as monaco from 'monaco-editor';
import { MonacoBinding } from 'y-monaco';
import { useUser } from '../../auth';
import { colorFromId } from '../../utils/color';

const SERVER_WS = import.meta.env.VITE_WEBSOCKET_URL || 'ws://localhost:3002/yjs';
type Mode = 'note' | 'code';

export function RoomEditor({ roomId }: { roomId: string }) {
  const [mode, setMode] = React.useState<Mode>('note');
  const monacoRef = React.useRef<monaco.editor.IStandaloneCodeEditor | null>(null);

  const { user } = useUser();
  const userId = (user as any)?.sub || 'guest';
  const userName = (user as any)?.name || 'Guest';
  const userColor = colorFromId(userId);

  const [ydoc] = React.useState(() => new Y.Doc());
  const [provider] = React.useState(() => new WebsocketProvider(SERVER_WS, roomId, ydoc));
  const [connected, setConnected] = React.useState(false);
  const awareness = provider.awareness;

  const [title, setTitle] = React.useState('Untitled Room');
  const titleText = React.useMemo(() => ydoc.getText('roomTitle'), [ydoc]);

  React.useEffect(() => {
    new IndexeddbPersistence(roomId, ydoc);
    const onStatus = (e: any) => setConnected(e.status === 'connected');
    provider.on('status', onStatus);
    awareness.setLocalStateField('user', { id: userId, name: userName, color: userColor });
    const titleObserver = () => setTitle(titleText.toString() || 'Untitled Room');
    titleText.observe(titleObserver); titleObserver();
    return () => { provider.off('status', onStatus); titleText.unobserve(titleObserver); };
  }, [provider, roomId, ydoc, userId, userName, userColor, titleText, awareness]);

  const [peers, setPeers] = React.useState<{id: string, name: string, color: string}[]>([]);
  React.useEffect(() => {
    const update = () => {
      const states = Array.from(awareness.getStates().values()) as any[];
      setPeers(states.map(s => s.user).filter(Boolean));
    };
    awareness.on('change', update); update();
    return () => awareness.off('change', update);
  }, [awareness]);

  return (
    <Card shadow="sm" p="md" radius="xl" withBorder>
      <Grid>
        <Grid.Col span={{ base: 12, md: 9 }}>
          <Group justify="space-between" mb="md" wrap="nowrap">
            <TextInput value={title} onChange={(e) => {
              setTitle(e.currentTarget.value);
              titleText.delete(0, titleText.length); titleText.insert(0, e.currentTarget.value);
            }} placeholder="Room title" style={{ flex: 1 }} />
            <SegmentedControl value={mode} onChange={(v) => setMode(v as Mode)} data={[
              { label: 'Note', value: 'note' },
              { label: 'Code', value: 'code' },
            ]} />
            <Badge variant={connected ? 'light' : 'outline'} color={connected ? 'green' : 'red'}>
              {connected ? 'Live' : 'Offline'}
            </Badge>
          </Group>

          {mode === 'note' ? (
            <NoteEditor ydoc={ydoc} />
          ) : (
            <CodeEditor ydoc={ydoc} monacoRef={monacoRef} awareness={awareness} userId={userId} userColor={userColor} />
          )}
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 3 }}>
          <Card withBorder>
            <Title order={5} mb="sm">People here</Title>
            <Stack gap="sm">
              {peers.length === 0 && <div>No one else here yet</div>}
              {peers.map((p) => (
                <Group key={p.id} gap="sm">
                  <Avatar radius="xl" style={{ background: p.color }}>{p.name?.[0] || 'U'}</Avatar>
                  <div>{p.name}</div>
                </Group>
              ))}
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Card>
  );
}

// ---- Slate helpers ----
const Element = (props: any) => {
  const { attributes, children, element } = props;
  switch (element.type) {
    case 'heading-one': return <h1 {...attributes}>{children}</h1>;
    case 'heading-two': return <h2 {...attributes}>{children}</h2>;
    case 'bulleted-list': return <ul {...attributes}>{children}</ul>;
    case 'list-item': return <li {...attributes}>{children}</li>;
    case 'code': return <pre {...attributes}><code>{children}</code></pre>;
    default: return <p {...attributes}>{children}</p>;
  }
};

function MarkButton({ editor, type, label }: { editor: Editor; type: string; label: string }) {
  const toggle = () => {
    const marks: any = Editor.marks(editor) || {};
    marks[type] ? Editor.removeMark(editor, type) : Editor.addMark(editor, type, true);
  };
  return <Button size="compact-sm" variant="light" onClick={toggle}>{label}</Button>;
}
function BlockButton({ editor, type, label }: { editor: Editor; type: string; label: string }) {
  return <Button size="compact-sm" variant="light" onClick={() => Transforms.setNodes(editor, { type })}>{label}</Button>;
}

function NoteEditor({ ydoc }: { ydoc: Y.Doc }) {
  const initialValue: Descendant[] = [
    { type: 'paragraph', children: [{ text: 'Write together in real-time. Try bold/italic/underline/code and headings.' }] },
  ];

  // Create/get Y.XmlText, seed with initial Slate nodes if empty
  const sharedType = React.useMemo(() => {
    const t = ydoc.get('slate-content', Y.XmlText) as Y.XmlText;
    if (t.length === 0) {
      t.applyDelta(slateNodesToInsertDelta(initialValue as any));
    }
    return t;
  }, [ydoc]);

  const editor = React.useMemo(() => withYjs(withReact(createEditor()), sharedType), [sharedType]);

  React.useMemo(() => {
    const { normalizeNode } = editor;
    editor.normalizeNode = (entry) => {
      const [node] = entry;
      if (!Editor.isEditor(node) || node.children.length > 0) return normalizeNode(entry);
      Transforms.insertNodes(editor, { type: 'paragraph', children: [{ text: '' }] }, { at: [0] });
    };
    return editor;
  }, [editor]);

  React.useEffect(() => {
    YjsEditor.connect(editor);
    return () => YjsEditor.disconnect(editor);
  }, [editor]);

  const [value, setValue] = React.useState<Descendant[]>([]);
  return (
    <Slate editor={editor} initialValue={value} onChange={setValue}>
      <Group mb="xs" gap="xs" wrap="wrap">
        <MarkButton editor={editor} type="bold" label="Bold" />
        <MarkButton editor={editor} type="italic" label="Italic" />
        <MarkButton editor={editor} type="underline" label="Underline" />
        <MarkButton editor={editor} type="code" label="Code" />
        <BlockButton editor={editor} type="heading-one" label="H1" />
        <BlockButton editor={editor} type="heading-two" label="H2" />
        <BlockButton editor={editor} type="bulleted-list" label="• List" />
        <BlockButton editor={editor} type="paragraph" label="¶" />
      </Group>
      <Editable placeholder="Type here..." renderElement={Element} spellCheck autoFocus
        style={{ minHeight: 420, fontSize: 16, lineHeight: 1.7, padding: 8 }} />
    </Slate>
  );
}

// ---- Monaco ----
function CodeEditor({
  ydoc, monacoRef, awareness, userId, userColor,
}: {
  ydoc: Y.Doc;
  monacoRef: React.RefObject<monaco.editor.IStandaloneCodeEditor>;
  awareness: any;
  userId: string;
  userColor: string;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [lang, setLang] = React.useState('typescript');
  const decorationsRef = React.useRef<string[]>([]);

  React.useEffect(() => {
    if (!containerRef.current) return;
    const model = monaco.editor.createModel(
      '// Shared code buffer\n\nfunction hello() {\n  console.log("hi");\n}\n', lang
    );
    const editor = monaco.editor.create(containerRef.current, {
      model, automaticLayout: true, minimap: { enabled: false },
    });
    monacoRef.current = editor;

    const yText = ydoc.getText('monaco');
    const binding = new MonacoBinding(yText, model, new Set([editor]), ydoc);

    const cursorListener = editor.onDidChangeCursorPosition((e) => {
      awareness.setLocalStateField('cursor', { position: e.position });
    });

    const renderCursors = () => {
      const states = Array.from(awareness.getStates().values());
      const decos = [];
      for (const s of states) {
        if (!s.user || s.user.id === userId) continue;
        const pos = s.cursor?.position;
        if (!pos) continue;
        decos.push({
          range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
          options: { className: 'remote-cursor' }
        });
      }
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decos as any);
    };

    awareness.on('change', renderCursors); renderCursors();

    return () => {
      awareness.off('change', renderCursors);
      cursorListener.dispose();
      binding.destroy();
      editor.dispose();
      model.dispose();
    };
  }, [ydoc, monacoRef, awareness, userId, lang]);

  return (
    <div>
      <Group mb="xs" gap="xs">
        <Select value={lang} onChange={(v) => setLang(v || 'typescript')}
          data={['typescript','javascript','json','css','html','python'].map(v => ({label: v, value: v}))}
          placeholder="Language" />
      </Group>
      <div ref={containerRef} style={{ height: 480, width: '100%' }} />
    </div>
  );
}
