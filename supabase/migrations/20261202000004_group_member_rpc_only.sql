-- Group membership changes must go through the validated security-definer RPCs.
drop policy if exists group_members_update on public.group_members;
revoke update (role, left_at) on public.group_members from authenticated;
