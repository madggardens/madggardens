-- Keep assigned slugs reserved even if a garden is permanently removed.
create table private.garden_slug_reservations (slug text primary key);

create function private.reserve_garden_slug()
returns text
language plpgsql
set search_path = ''
as $$
declare
  nouns constant text[] := string_to_array(
    'abeja abeto agave albatros alcorque alondra amapola arce ardilla azahar baladre bambu bellota brezo brote buho calandria cardo cedro cereza ciervo cipres clavel colibri corzo dalia encina enebro espliego fresa fresno gardenia ginkgo gorrion grillo haya helecho hiedra higuera iris jazmin jara laurel lavanda libelula lirio magnolia malva manzano margarita mirlo musgo nogal olivo olmo orquidea petirrojo pino polen retama romero rosal salvia sauce semilla tilo tomillo trebol tulipan urraca verbena violeta',
    ' '
  );
  colors constant text[] := string_to_array(
    'aguamarina albaricoque albero ambar amatista anil arena avellana azul berenjena blanco borgona bronce burdeos cacao caldera canela caoba caramelo carmesi ceniza cereza champan cian cobre colorado coral crema dorado escarlata esmeralda fresa fucsia grafito granate gris hueso indigo jade lavanda lila lima limon magenta malva mandarina marfil marron melon menta miel morado naranja ocre oliva onice orquidea perla pistacho plata plomo rojo rosa rubi salmon sepia terracota trigo turquesa uva verde violeta zafiro',
    ' '
  );
  adjectives constant text[] := string_to_array(
    'activo alegre amable audaz atento brillante calido campestre cercano claro curioso discreto diverso dulce elegante errante especial esplendido estival festivo fino florido frondoso fresco fugaz gentil generoso grande habil inquieto jovial joven libre ligero limpio listo lucido luminoso menudo modesto natural noble nuevo nutrido ondulante paciente placido poblado precoz radiante rapido risueno robusto rustico sabio salpicado sereno silvestre simpatico social solitario sonoro sutil templado tenaz tenue tibio tranquilo urbano valiente veloz vivaz',
    ' '
  );
  candidate text;
begin
  for attempt in 1..128 loop
    candidate := concat_ws('-',
      nouns[1 + floor(random() * cardinality(nouns))::integer],
      colors[1 + floor(random() * cardinality(colors))::integer],
      adjectives[1 + floor(random() * cardinality(adjectives))::integer]
    );
    insert into private.garden_slug_reservations (slug) values (candidate)
    on conflict do nothing;
    if found then return candidate; end if;
  end loop;
  raise exception 'Could not reserve a unique garden slug';
end;
$$;

alter table public.guerrilla_gardens add column slug text;

-- A URL backfill is not a garden edit and must preserve updated_at.
alter table public.guerrilla_gardens disable trigger guerrilla_gardens_set_updated_at;
update public.guerrilla_gardens set slug = private.reserve_garden_slug();
alter table public.guerrilla_gardens enable trigger guerrilla_gardens_set_updated_at;

alter table public.guerrilla_gardens
  alter column slug set not null,
  add constraint guerrilla_gardens_slug_format check (slug ~ '^[a-z]+-[a-z]+-[a-z]+$'),
  add constraint guerrilla_gardens_slug_key unique (slug);

create function private.set_garden_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.slug := private.reserve_garden_slug();
  elsif new.slug is distinct from old.slug then
    raise exception 'Garden slugs cannot change';
  end if;
  return new;
end;
$$;

create trigger set_garden_slug
before insert or update of slug on public.guerrilla_gardens
for each row execute function private.set_garden_slug();

create function public.get_visible_garden_by_reference(
  p_id uuid default null,
  p_slug text default null,
  p_viewer_id uuid default null,
  p_is_admin boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.get_visible_garden(garden.id, p_viewer_id, p_is_admin)
    || jsonb_build_object('slug', garden.slug)
  from public.guerrilla_gardens garden
  where garden.id = p_id or garden.slug = p_slug;
$$;

revoke all on function public.get_visible_garden_by_reference(uuid, text, uuid, boolean)
from public, anon, authenticated;
grant execute on function public.get_visible_garden_by_reference(uuid, text, uuid, boolean)
to service_role;
