create or replace function private.apply_approved_suggestion_plants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'aprobada' and new.status = 'aprobada' then
    if new.plants_present then
      delete from public.garden_plants where garden_id = new.garden_id;
    end if;
    if new.plants_present or exists (
      select 1 from public.garden_suggestion_plants where suggestion_id = new.id
    ) then
      insert into public.garden_plants (
        garden_id, taxon_id, scientific_name, common_name, rank, family,
        photo_url, photo_attribution, photo_license_code
      )
      select
        new.garden_id, plant.taxon_id, plant.scientific_name, plant.common_name,
        plant.rank, plant.family, plant.photo_url, plant.photo_attribution,
        plant.photo_license_code
      from public.garden_suggestion_plants as plant
      where plant.suggestion_id = new.id
      on conflict (garden_id, taxon_id) do update set
        scientific_name = excluded.scientific_name,
        common_name = excluded.common_name,
        rank = excluded.rank,
        family = excluded.family,
        photo_url = excluded.photo_url,
        photo_attribution = excluded.photo_attribution,
        photo_license_code = excluded.photo_license_code;
    end if;
  end if;
  return new;
end;
$$;
