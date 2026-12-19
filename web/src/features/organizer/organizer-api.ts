import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteTasksById,
  getTasks,
  patchTasksById,
  postTasks,
  unwrap,
  type Task,
} from '@/lib/api/client';
import { client } from '@/lib/api/generated/client.gen';
import { FINANCE } from '@/features/finance/hooks';

export type OrganizerItem = Task & { reserved: boolean; remindAt: string | null };

export type OrganizerInput = Pick<
  Task,
  'title' | 'kind' | 'dueAt' | 'priority' | 'amount' | 'currency'
>;
export type OrganizerUpdate = Partial<OrganizerInput & Pick<Task, 'completed'>>;

const security = [{ scheme: 'bearer' as const, type: 'http' as const }];
const headers = { 'Content-Type': 'application/json' };

export const organizerApi = {
  // The generated Task type may precede the reservation and reminder fields.
  list: async () => ({ items: (await unwrap(getTasks())).items as OrganizerItem[] }),
  create: async (body: OrganizerInput) => (await unwrap(postTasks({ body }))) as OrganizerItem,
  update: async (id: string, body: OrganizerUpdate) =>
    (await unwrap(patchTasksById({ path: { id }, body }))) as OrganizerItem,
  reserve: (id: string, reserved: boolean) =>
    unwrap(
      client.post<{ 200: OrganizerItem }>({
        url: '/v1/tasks/{id}/reserve',
        path: { id },
        body: { reserved },
        headers,
        security,
      }),
    ),
  reminder: (id: string, remindAt: string | null) =>
    unwrap(
      client.post<{ 200: OrganizerItem }>({
        url: '/v1/tasks/{id}/reminder',
        path: { id },
        body: { remindAt },
        headers,
        security,
      }),
    ),
  remove: async (id: string) => {
    await unwrap(deleteTasksById({ path: { id } }));
  },
};

const key = ['organizer', 'tasks'] as const;

export const useOrganizerItems = () => useQuery({ queryKey: key, queryFn: organizerApi.list });

export function useOrganizerActions() {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: [FINANCE] }),
    ]);
  const create = useMutation({
    mutationFn: (body: OrganizerInput) => organizerApi.create(body),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: OrganizerUpdate }) =>
      organizerApi.update(id, body),
    onSuccess: refresh,
  });
  const reserve = useMutation({
    mutationFn: ({ id, reserved }: { id: string; reserved: boolean }) =>
      organizerApi.reserve(id, reserved),
    onSuccess: refresh,
  });
  const reminder = useMutation({
    mutationFn: ({ id, remindAt }: { id: string; remindAt: string | null }) =>
      organizerApi.reminder(id, remindAt),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => organizerApi.remove(id),
    onSuccess: refresh,
  });
  return { create, update, remove, reserve, reminder };
}
