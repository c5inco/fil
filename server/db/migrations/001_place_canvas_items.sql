-- One transaction per batch of moves. Return only the items whose version
-- still matches, so the caller can retry a concurrent edit on its own.
create function public.place_canvas_items(board uuid, items jsonb) returns setof uuid
language sql security invoker set search_path = '' as $$
  update public.canvas_items as c
     set content = m.content, version = c.version + 1, updated_at = now()
    from jsonb_to_recordset(items) as m(id uuid, version integer, content jsonb)
   where c.canvas_id = board and c.id = m.id and c.version = m.version and not c.deleted
  returning c.id
$$;

revoke all on function public.place_canvas_items(uuid, jsonb) from public;
grant execute on function public.place_canvas_items(uuid, jsonb) to service_role;
