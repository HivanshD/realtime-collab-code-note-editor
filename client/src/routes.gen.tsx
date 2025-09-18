import * as React from 'react';
import { createRootRoute, createRoute, Link, Outlet } from '@tanstack/react-router';
import { AppShell, Group, Title, Button, TextInput, Avatar } from '@mantine/core';
import { v4 as uuidv4 } from 'uuid';
import { useUser } from './auth';
import { RoomEditor } from './routes/room/RoomEditor';

function RootLayout() {
  const [room, setRoom] = React.useState('');
  const { isAuthenticated, loginWithRedirect, logout, user } = useUser();

  return (
    <AppShell header={{ height: 64 }} navbar={{ width: 260, breakpoint: 'sm' }} padding="md">
      <AppShell.Header>
        <Group justify="space-between" px="md" h="100%">
          <Title order={3}>Realtime Collab Editor</Title>
          <Group gap="sm">
            <TextInput placeholder="room-id" value={room} onChange={(e) => setRoom(e.currentTarget.value)} />
            <Link to="/room/$id" params={{ id: room || uuidv4() }}>
              <Button>Join</Button>
            </Link>
            {isAuthenticated ? (
              <Group gap="xs">
                <Avatar src={(user as any)?.picture} alt="me" radius="xl" />
                <Button variant="light" onClick={() => logout?.({ logoutParams: { returnTo: window.location.origin } })}>Logout</Button>
              </Group>
            ) : (
              <Button onClick={() => loginWithRedirect?.()}>Login</Button>
            )}
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md">
        <div>Pick a room ID, open in two tabs, and type. Toggle Note/Code on top bar.</div>
      </AppShell.Navbar>
      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

function RoomPage() {
  // TanStack Router passes params via internal state; fall back to URL if needed
  const id = (window as any).__tanstackRouter?.state?.location?.params?.id
    ?? new URLSearchParams(window.location.search).get('id')
    ?? 'default';
  return <RoomEditor roomId={id} />;
}

export const rootRoute = createRootRoute({ component: RootLayout });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <div /> });
const roomRoute = createRoute({ getParentRoute: () => rootRoute, path: '/room/$id', component: RoomPage });
export const routeTree = rootRoute.addChildren([indexRoute, roomRoute]);
