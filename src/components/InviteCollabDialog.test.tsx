import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteCollabDialog } from './InviteCollabDialog';

const mocks = vi.hoisted(() => ({ upload: vi.fn(), insert: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id: 'author' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  storage: { from: (bucket: string) => ({ upload: mocks.upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `${bucket}/${path}` } }) }) },
  from: (table: string) => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: { username: 'author' } }) }) }),
    insert: (payload: unknown) => {
      mocks.insert(table, payload);
      return table === 'post_collaborations' ? { select: () => ({ single: async () => ({ data: { id: 'invite' }, error: null }) }) } : Promise.resolve({ error: null });
    },
  }),
} }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upload.mockResolvedValue({ error: null });
  URL.createObjectURL = vi.fn(() => 'blob:attachment');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

async function openInvite() {
  const view = render(<InviteCollabDialog inviteeId="recipient" inviteeUsername="friend" />);
  fireEvent.click(screen.getByRole('button', { name: 'Collaborate' }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Our collab' } });
  fireEvent.change(screen.getByLabelText('Post caption'), { target: { value: 'Our pictures and video' } });
  return view;
}

describe('collaboration attachments', () => {
  it('attaches both pictures and a video to the sent invite', async () => {
    const { baseElement } = await openInvite();
    fireEvent.change(baseElement.querySelector('input[accept="image/*"]')!, { target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } });
    await screen.findByRole('img', { name: 'Attachment 1' });
    expect(screen.getByRole('button', { name: 'Add video' })).toBeEnabled();
    fireEvent.change(baseElement.querySelector('input[accept^="video/*"]')!, { target: { files: [new File(['video'], 'clip.mp4', { type: 'video/mp4' })] } });
    await screen.findByRole('button', { name: 'Remove video' });
    fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }));
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledWith('post_collaborations', expect.objectContaining({
      image_urls: expect.stringContaining('post-images/author/'), video_url: expect.stringContaining('post-videos/author/'),
    })));
  });

  it('lets a failed upload be retried without leaving sending enabled', async () => {
    mocks.upload.mockRejectedValueOnce(new Error('Network interrupted'));
    const { baseElement } = await openInvite();
    const input = baseElement.querySelector('input[accept="image/*"]')!;
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Upload failed' })));
    expect(screen.getByRole('button', { name: 'Send Invite' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add image' })).toBeEnabled();
    fireEvent.change(input, { target: { files: [file] } });
    await screen.findByRole('img', { name: 'Attachment 1' });
    expect(screen.getByRole('button', { name: 'Send Invite' })).toBeEnabled();
  });

  it('rejects videos over 5 GB before uploading', async () => {
    const { baseElement } = await openInvite();
    const file = new File(['video'], 'large.mp4', { type: 'video/mp4' });
    Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024 * 1024 + 1 });
    fireEvent.change(baseElement.querySelector('input[accept^="video/*"]')!, { target: { files: [file] } });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Video must be 5 GB or smaller' }));
  });
});
