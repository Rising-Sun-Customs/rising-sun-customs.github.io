begin;
create table if not exists public.rsc_documents (key text primary key check(key in ('catalog','portal')),data jsonb not null check(jsonb_typeof(data)='object'),revision integer not null default 1 check(revision > 0),updated_at timestamptz not null default now());
create table if not exists public.rsc_announcements (id uuid primary key,document jsonb not null check(jsonb_typeof(document)='object'),created_at timestamptz not null default now(),delivery text not null default 'pending' check(delivery in ('pending','sent','failed','unknown')),discord_message_id text);
create table if not exists public.rsc_audit (id bigint generated always as identity primary key,actor_id text not null,actor_name text not null,action text not null,target text not null,created_at timestamptz not null default now());
alter table public.rsc_documents enable row level security;
alter table public.rsc_announcements enable row level security;
alter table public.rsc_audit enable row level security;
revoke all on public.rsc_documents, public.rsc_announcements, public.rsc_audit from public, anon, authenticated;
grant select on public.rsc_documents to anon, authenticated;
grant select(id, document, created_at) on public.rsc_announcements to anon, authenticated;
grant all on public.rsc_documents, public.rsc_announcements, public.rsc_audit to service_role;
grant usage, select on sequence public.rsc_audit_id_seq to service_role;
drop policy if exists rsc_public_read_documents on public.rsc_documents;
create policy rsc_public_read_documents on public.rsc_documents for select to anon, authenticated using (true);
drop policy if exists rsc_public_read_announcements on public.rsc_announcements;
create policy rsc_public_read_announcements on public.rsc_announcements for select to anon, authenticated using (true);
create or replace function public.rsc_save_document(p_key text,p_data jsonb,p_revision integer,p_actor_id text,p_actor_name text)
returns table(data jsonb,revision integer)
language plpgsql security invoker set search_path=public as $func$
declare updated public.rsc_documents%rowtype;
begin
 update public.rsc_documents d set data=p_data,revision=d.revision+1,updated_at=now()
 where d.key=p_key and d.revision=p_revision returning d.* into updated;
 if not found then return; end if;
 insert into public.rsc_audit(actor_id,actor_name,action,target) values(p_actor_id,p_actor_name,'save',p_key);
 return query select updated.data,updated.revision;
end $func$;
revoke all on function public.rsc_save_document(text,jsonb,integer,text,text) from public,anon,authenticated;
grant execute on function public.rsc_save_document(text,jsonb,integer,text,text) to service_role;
create or replace function public.rsc_create_announcement(p_document jsonb,p_actor_id text,p_actor_name text)
returns void language plpgsql security invoker set search_path=public as $func$
begin
 insert into public.rsc_announcements(id,document,created_at) values((p_document->>'id')::uuid,p_document,(p_document->>'createdAt')::timestamptz);
 insert into public.rsc_audit(actor_id,actor_name,action,target) values(p_actor_id,p_actor_name,'publish',p_document->>'title');
end $func$;
revoke all on function public.rsc_create_announcement(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.rsc_create_announcement(jsonb,text,text) to service_role;

insert into public.rsc_documents(key,data) values ('catalog',$rsc_seed${
  "business": "Rising Sun Customs",
  "location": "Postal 865",
  "currency": "USD",
  "catalogVersion": 2,
  "source": {
    "spreadsheet": "https://docs.google.com/spreadsheets/d/1Be0BqXOhvXf09z7pDPTtDc0v92pdqRhver1UbrhL-_k/edit",
    "tabs": [
      {
        "name": "Pricing Guide",
        "gid": 1585730618
      },
      {
        "name": "Cosmetics & Performance Pricing Guide",
        "gid": 1264498883
      }
    ]
  },
  "categories": [
    {
      "id": "repairs",
      "name": "Repairs & Servicing",
      "items": [
        {
          "id": "repairs-4",
          "name": "Body Repair",
          "description": "Body Repairs",
          "price": 85,
          "type": "repair",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 51,
            "business-1": 72,
            "business-2": 60,
            "business-3": 47,
            "employee": 43
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 4
          },
          "blockedDiscounts": []
        },
        {
          "id": "repairs-5",
          "name": "Body & Engine Repair",
          "description": "Body and Engine Repairs (use x1 Adv. Repair Kit)",
          "price": 600,
          "type": "repair",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 360,
            "business-1": 510,
            "business-2": 420,
            "business-3": 330,
            "employee": 300
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 5
          },
          "blockedDiscounts": []
        },
        {
          "id": "repairs-6",
          "name": "Partial Internal Rebuild",
          "description": "Half or less than half of the internals were rebuilt",
          "price": 900,
          "type": "repair",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 540,
            "business-1": 765,
            "business-2": 630,
            "business-3": 495,
            "employee": 450
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 6
          },
          "blockedDiscounts": []
        },
        {
          "id": "repairs-7",
          "name": "Full Internal Rebuild",
          "description": "More than half or all internals were rebuilt",
          "price": 1300,
          "type": "repair",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 780,
            "business-1": 1105,
            "business-2": 910,
            "business-3": 715,
            "employee": 650
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 7
          },
          "blockedDiscounts": []
        },
        {
          "id": "repairs-8",
          "name": "Full Repair & Rebuild",
          "description": "Full Repair and Full Service (Adv Kit + Full Rebuild)",
          "price": 1550,
          "type": "repair",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 930,
            "business-1": 1318,
            "business-2": 1085,
            "business-3": 853,
            "employee": 775
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 8
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "mobile",
      "name": "Mobile Repairs & Servicing",
      "items": [
        {
          "id": "mobile-11",
          "name": "Callout Fee",
          "description": "Mobile Repair Callout Fee",
          "price": 350,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 11
          },
          "blockedDiscounts": []
        },
        {
          "id": "mobile-12",
          "name": "Body Repair",
          "description": "Body Repairs",
          "price": 255,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 255,
            "emergency": 153,
            "business-1": 217,
            "business-2": 179,
            "business-3": 140,
            "employee": 128
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 12
          },
          "blockedDiscounts": []
        },
        {
          "id": "mobile-13",
          "name": "Body & Engine Repair",
          "description": "Body and Engine Repairs (use x1 Adv. Repair Kit)",
          "price": 800,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 800,
            "emergency": 480,
            "business-1": 680,
            "business-2": 560,
            "business-3": 440,
            "employee": 400
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 13
          },
          "blockedDiscounts": []
        },
        {
          "id": "mobile-14",
          "name": "Partial Internal Rebuild",
          "description": "Half or less than half of the internals were rebuilt",
          "price": 1250,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 1250,
            "emergency": 750,
            "business-1": 1063,
            "business-2": 875,
            "business-3": 688,
            "employee": 625
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 14
          },
          "blockedDiscounts": []
        },
        {
          "id": "mobile-15",
          "name": "Full Internal Rebuild",
          "description": "More than half or all internals were rebuilt",
          "price": 1800,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 1800,
            "emergency": 1080,
            "business-1": 1530,
            "business-2": 1260,
            "business-3": 990,
            "employee": 900
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 15
          },
          "blockedDiscounts": []
        },
        {
          "id": "mobile-16",
          "name": "Full Repair & Rebuild",
          "description": "Full Repair and Full Service (Adv Kit + Full Rebuild)",
          "price": 2200,
          "type": "mobile",
          "quantity": true,
          "discountPrices": {
            "member": 2200,
            "emergency": 1320,
            "business-1": 1870,
            "business-2": 1540,
            "business-3": 1210,
            "employee": 1100
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 16
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "tuning",
      "name": "Tuning & Stancing",
      "items": [
        {
          "id": "tuning-19",
          "name": "Retune",
          "description": "Retune (Vehicle was already tuned and needed to be tuned again)",
          "price": 350,
          "type": "tuning",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 19
          },
          "blockedDiscounts": []
        },
        {
          "id": "tuning-20",
          "name": "Body Repair",
          "description": "Suspension and wheel stancing",
          "price": 500,
          "type": "tuning",
          "quantity": true,
          "discountPrices": {
            "member": 500,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 20
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "kits",
      "name": "Repair & Misc Kits",
      "items": [
        {
          "id": "kits-24",
          "name": "Basic Repair Kit",
          "description": "Basic Repair Kit",
          "price": 75,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 45,
            "business-1": 64,
            "business-2": 53,
            "business-3": 41,
            "employee": 38
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 24
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-25",
          "name": "Adv. Repair Kit",
          "description": "Advanced Repair Kit",
          "price": 150,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 90,
            "business-1": 128,
            "business-2": 105,
            "business-3": 83,
            "employee": 75
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 25
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-26",
          "name": "Body Repair Kit",
          "description": "Body Repair Kit",
          "price": 90,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 90,
            "emergency": 54,
            "business-1": 77,
            "business-2": 63,
            "business-3": 50,
            "employee": 45
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 26
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-27",
          "name": "Alt. Repair Kit",
          "description": "Alternator Repair Kit",
          "price": 350,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 27
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-28",
          "name": "Fuel Pump Repair Kit",
          "description": "Fuel Pump Repair Kit",
          "price": 450,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 270,
            "business-1": 383,
            "business-2": 315,
            "business-3": 248,
            "employee": 225
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 28
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-29",
          "name": "Gearbox Repair Kit",
          "description": "Gearbox Repair Kit",
          "price": 350,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 29
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-30",
          "name": "Turbo Repair Kit",
          "description": "Turbo Repair Kit",
          "price": 350,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 30
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-31",
          "name": "Suspen. Repair Kit",
          "description": "Suspension Repair Kit",
          "price": 350,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 350,
            "emergency": 210,
            "business-1": 298,
            "business-2": 245,
            "business-3": 193,
            "employee": 175
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 31
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-32",
          "name": "Piston Repair Kit",
          "description": "Piston Repair Kit",
          "price": 650,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 650,
            "emergency": 390,
            "business-1": 553,
            "business-2": 455,
            "business-3": 358,
            "employee": 325
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 32
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-33",
          "name": "Clutch Repair Kit",
          "description": "Clutch Repair Kit",
          "price": 250,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 250,
            "emergency": 150,
            "business-1": 213,
            "business-2": 175,
            "business-3": 138,
            "employee": 125
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 33
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-34",
          "name": "Brake Repair Kit",
          "description": "Brake Repair Kit",
          "price": 250,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 250,
            "emergency": 150,
            "business-1": 213,
            "business-2": 175,
            "business-3": 138,
            "employee": 125
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 34
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-35",
          "name": "Radi. Repair Kit",
          "description": "Radiator Repair Kit",
          "price": 450,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 270,
            "business-1": 383,
            "business-2": 315,
            "business-3": 248,
            "employee": 225
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 35
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-36",
          "name": "Hydr. Kit",
          "description": "Hydraulic Kit",
          "price": 150,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 90,
            "business-1": 128,
            "business-2": 105,
            "business-3": 83,
            "employee": 75
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 36
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-37",
          "name": "New Tires",
          "description": "x4 Vehicle Tires",
          "price": 1350,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 0,
            "emergency": 810,
            "business-1": 1148,
            "business-2": 945,
            "business-3": 743,
            "employee": 675
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 37
          },
          "blockedDiscounts": []
        },
        {
          "id": "kits-38",
          "name": "Cleaning Kit",
          "description": "Vehicle Cleaning Kit",
          "price": 200,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 200,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 38
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "misc",
      "name": "Miscellaneous",
      "items": [
        {
          "id": "misc-41",
          "name": "Car Wax",
          "description": "Basic Car Wax",
          "price": 30,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 30,
            "emergency": 18,
            "business-1": 26,
            "business-2": 21,
            "business-3": 17,
            "employee": 15
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 41
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-42",
          "name": "Adv. Car Wax",
          "description": "Advanced Car Wax",
          "price": 45,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 45,
            "emergency": 27,
            "business-1": 38,
            "business-2": 32,
            "business-3": 25,
            "employee": 23
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 42
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-43",
          "name": "Prem. Car Wax",
          "description": "Premium Car Wax",
          "price": 75,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 45,
            "business-1": 64,
            "business-2": 53,
            "business-3": 41,
            "employee": 38
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 43
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-44",
          "name": "Engine Oil",
          "description": "Engine Oil",
          "price": 75,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 45,
            "business-1": 64,
            "business-2": 53,
            "business-3": 41,
            "employee": 38
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 44
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-45",
          "name": "Air Filter",
          "description": "Air Filters",
          "price": 90,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 90,
            "emergency": 54,
            "business-1": 77,
            "business-2": 63,
            "business-3": 50,
            "employee": 45
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 45
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-46",
          "name": "Oil Filter",
          "description": "Oil Filters",
          "price": 100,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 100,
            "emergency": 60,
            "business-1": 85,
            "business-2": 70,
            "business-3": 55,
            "employee": 50
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 46
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-47",
          "name": "Racing Harness",
          "description": "Racing Harness",
          "price": 250,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 250,
            "emergency": 150,
            "business-1": 213,
            "business-2": 175,
            "business-3": 138,
            "employee": 125
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 47
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-48",
          "name": "Respray",
          "description": "Paint Can",
          "price": 45,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 45,
            "emergency": 150,
            "business-1": 38,
            "business-2": 32,
            "business-3": 25,
            "employee": 23
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 48
          },
          "priceNote": "Spreadsheet emergency rate is $150 on a $45 item because its formula references the preceding row. Preserved as listed; verify with management.",
          "blockedDiscounts": []
        },
        {
          "id": "misc-49",
          "name": "Vehicle Wrap",
          "description": "Livery Wrap",
          "price": 125,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 125,
            "emergency": 75,
            "business-1": 106,
            "business-2": 88,
            "business-3": 69,
            "employee": 63
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 49
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-50",
          "name": "Spark Plugs",
          "description": "Spark Plugs",
          "price": 75,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 45,
            "business-1": 64,
            "business-2": 53,
            "business-3": 41,
            "employee": 38
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 50
          },
          "blockedDiscounts": []
        },
        {
          "id": "misc-51",
          "name": "Wheel Weights",
          "description": "Wheel Weights",
          "price": 75,
          "type": "extra",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 45,
            "business-1": 64,
            "business-2": 53,
            "business-3": 41,
            "employee": 38
          },
          "source": {
            "tab": "Pricing Guide",
            "row": 51
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "membership-sales",
      "name": "Shop Memberships",
      "items": [
        {
          "id": "membership-sales-55",
          "name": "RSC Membership (1 Month)",
          "description": "Rising Sun Customs Shop Membership",
          "price": 125000,
          "type": "membership",
          "quantity": true,
          "discountPrices": {},
          "source": {
            "tab": "Pricing Guide",
            "row": 55
          },
          "blockedDiscounts": []
        },
        {
          "id": "membership-sales-56",
          "name": "RSC Membership (6 Months)",
          "description": "Rising Sun Customs Shop Membership",
          "price": 300000,
          "type": "membership",
          "quantity": true,
          "discountPrices": {},
          "source": {
            "tab": "Pricing Guide",
            "row": 56
          },
          "blockedDiscounts": []
        },
        {
          "id": "membership-sales-57",
          "name": "RSC Membership (1 Year)",
          "description": "Rising Sun Customs Shop Membership",
          "price": 1250000,
          "type": "membership",
          "quantity": true,
          "discountPrices": {},
          "source": {
            "tab": "Pricing Guide",
            "row": 57
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "individual-performance",
      "name": "Individual Performance Upgrades",
      "items": [
        {
          "id": "individual-performance-4",
          "name": "Gearbox Upgrade",
          "description": "Race Automatic Transmission, Semi-DCT Gearbox, Manual Transmission",
          "price": 400,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 300,
            "emergency": 240,
            "business-1": 340,
            "business-2": 280,
            "business-3": 220,
            "employee": 200
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 4
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-5",
          "name": "Engine Upgrade",
          "description": "Stage One, Two, Three & Four Engines",
          "price": 1400,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 1050,
            "emergency": 840,
            "business-1": 1190,
            "business-2": 980,
            "business-3": 770,
            "employee": 700
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 5
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-6",
          "name": "Brakes Upgrade",
          "description": "Brake Upgrades",
          "price": 700,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 525,
            "emergency": 420,
            "business-1": 595,
            "business-2": 490,
            "business-3": 385,
            "employee": 350
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 6
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-7",
          "name": "Transmission Upgrade",
          "description": "Transmission Upgrades",
          "price": 900,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 675,
            "emergency": 540,
            "business-1": 765,
            "business-2": 630,
            "business-3": 495,
            "employee": 450
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 7
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-8",
          "name": "Suspension Upgrade",
          "description": "Suspension Upgrades",
          "price": 600,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 360,
            "business-1": 510,
            "business-2": 420,
            "business-3": 330,
            "employee": 300
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 8
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-9",
          "name": "Turbo Upgrade",
          "description": "27mm, 35mm, 42mm, and 52mm turbos",
          "price": 900,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 675,
            "emergency": 540,
            "business-1": 765,
            "business-2": 630,
            "business-3": 495,
            "employee": 450
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 9
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-10",
          "name": "Armor Upgrade",
          "description": "Vehicle Armor Upgrades",
          "price": 600,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 360,
            "business-1": 510,
            "business-2": 420,
            "business-3": 330,
            "employee": 300
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 10
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-11",
          "name": "Tuning Chip",
          "description": "Electronic Tuning Chip",
          "price": 1200,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 900,
            "emergency": 720,
            "business-1": 1020,
            "business-2": 840,
            "business-3": 660,
            "employee": 600
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 11
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-12",
          "name": "Anti-Lag System",
          "description": "Anti-Lag",
          "price": 600,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 360,
            "business-1": 510,
            "business-2": 420,
            "business-3": 330,
            "employee": 300
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 12
          },
          "blockedDiscounts": []
        },
        {
          "id": "individual-performance-13",
          "name": "Nitrous System",
          "description": "Nitrous Kit",
          "price": 1550,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 1163,
            "emergency": 930,
            "business-1": 1318,
            "business-2": 1085,
            "business-3": 853,
            "employee": 775
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 13
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "package-performance",
      "name": "Package Performance Upgrades",
      "items": [
        {
          "id": "package-performance-16",
          "name": "Full Upgrade",
          "description": "Gearbox, Engine, Brakes, Transmission, Suspension, Armor & Turbo Upgrades",
          "price": 6700,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 5025,
            "emergency": 4020,
            "business-1": 5695,
            "business-2": 4690,
            "business-3": 3685,
            "employee": 3350
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 16
          },
          "blockedDiscounts": []
        },
        {
          "id": "package-performance-17",
          "name": "Performance Upgrade",
          "description": "Gearbox, Engine, Transmission, Tuning Chip & Turbo Upgrades",
          "price": 1800,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 1350,
            "emergency": 1080,
            "business-1": 1530,
            "business-2": 1260,
            "business-3": 990,
            "employee": 900
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 17
          },
          "blockedDiscounts": []
        },
        {
          "id": "package-performance-18",
          "name": "Maintenance Upgrade",
          "description": "Brakes, Suspension & Armor Upgrades",
          "price": 1900,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 1425,
            "emergency": 1140,
            "business-1": 1615,
            "business-2": 1330,
            "business-3": 1045,
            "employee": 950
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 18
          },
          "blockedDiscounts": []
        },
        {
          "id": "package-performance-19",
          "name": "Boost Upgrade",
          "description": "Anti-Lag System & Nitrous System",
          "price": 2150,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 1613,
            "emergency": 1290,
            "business-1": 1828,
            "business-2": 1505,
            "business-3": 1183,
            "employee": 1075
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 19
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "tier-5-performance",
      "name": "Tier 5 Performance Upgrades",
      "items": [
        {
          "id": "tier-5-performance-22",
          "name": "100mm Turbo",
          "description": "Installation of a 100mm Turbo Upgrade",
          "price": 2700,
          "type": "performance",
          "quantity": true,
          "discountPrices": {
            "member": 2025,
            "emergency": 1620,
            "business-1": 2295,
            "business-2": 1890,
            "business-3": 1485,
            "employee": 1350
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 22
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    },
    {
      "id": "cosmetics",
      "name": "Cosmetics & Customization",
      "items": [
        {
          "id": "cosmetics-25",
          "name": "Spoiler",
          "description": "Installation or replacement of a vehicle's spoiler",
          "price": 500,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 375,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 25
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-26",
          "name": "Side Skirt",
          "description": "Customization of the vehicle's side skirts",
          "price": 500,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 375,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 26
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-27",
          "name": "Exhaust",
          "description": "Installation or replacement of exhaust components",
          "price": 1200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 900,
            "emergency": 720,
            "business-1": 1020,
            "business-2": 840,
            "business-3": 660,
            "employee": 600
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 27
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-28",
          "name": "Grille",
          "description": "Customization of the vehicle's front grille",
          "price": 300,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 225,
            "emergency": 180,
            "business-1": 255,
            "business-2": 210,
            "business-3": 165,
            "employee": 150
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 28
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-29",
          "name": "Roof",
          "description": "Modification of the vehicle's roof and roof accessories",
          "price": 600,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 450,
            "emergency": 360,
            "business-1": 510,
            "business-2": 420,
            "business-3": 330,
            "employee": 300
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 29
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-30",
          "name": "Vehicle Horn",
          "description": "Customization of the vehicle's horn sound",
          "price": 150,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 113,
            "emergency": 90,
            "business-1": 128,
            "business-2": 105,
            "business-3": 83,
            "employee": 75
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 30
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-31",
          "name": "Livery",
          "description": "Application or replacement of vehicle liveries and graphics",
          "price": 500,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 375,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 31
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-32",
          "name": "License Plate Style",
          "description": "Customization of the license plate's appearance",
          "price": 100,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 75,
            "emergency": 60,
            "business-1": 85,
            "business-2": 70,
            "business-3": 55,
            "employee": 50
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 32
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-33",
          "name": "Engine Sound",
          "description": "Modification of the vehicle's engine sound",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 33
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-34",
          "name": "Respray",
          "description": "Body & Tire Respray",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 34
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-35",
          "name": "Window Tint",
          "description": "Adjustment of the vehicle's window tint",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 35
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-36",
          "name": "Head Lights",
          "description": "Installation or customization of vehicle headlights",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 36
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-37",
          "name": "Xeon Color Change",
          "description": "Customization of xenon headlight colors",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 37
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-38",
          "name": "Neon Underglow",
          "description": "Installation or customization of underbody neon lighting",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 38
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-39",
          "name": "Tyre Smoke",
          "description": "Customization of tire smoke colors",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 39
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-40",
          "name": "Tire Rim",
          "description": "Installation or replacement of custom wheel rims",
          "price": 250,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 188,
            "emergency": 150,
            "business-1": 213,
            "business-2": 175,
            "business-3": 138,
            "employee": 125
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 40
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-41",
          "name": "Front Bumper",
          "description": "Customization of the vehicle's front bumper",
          "price": 500,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 375,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 41
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-42",
          "name": "Rear Bumper",
          "description": "Customization of the vehicle's rear bumper",
          "price": 500,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 375,
            "emergency": 300,
            "business-1": 425,
            "business-2": 350,
            "business-3": 275,
            "employee": 250
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 42
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-43",
          "name": "Hood",
          "description": "Installation or replacement of custom hoods",
          "price": 900,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 675,
            "emergency": 540,
            "business-1": 765,
            "business-2": 630,
            "business-3": 495,
            "employee": 450
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 43
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-44",
          "name": "Fender",
          "description": "Customization of the vehicle's fenders",
          "price": 450,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 338,
            "emergency": 270,
            "business-1": 383,
            "business-2": 315,
            "business-3": 248,
            "employee": 225
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 44
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-45",
          "name": "Rollcage & Frame",
          "description": "Installation or customization of rollcages and frame components",
          "price": 850,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 638,
            "emergency": 510,
            "business-1": 723,
            "business-2": 595,
            "business-3": 468,
            "employee": 425
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 45
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-46",
          "name": "Shifter Upgrade",
          "description": "Customization of the vehicle's gear shifter",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 46
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-47",
          "name": "Plaque Upgrade",
          "description": "Installation or replacement of decorative vehicle plaques",
          "price": 200,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 150,
            "emergency": 120,
            "business-1": 170,
            "business-2": 140,
            "business-3": 110,
            "employee": 100
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 47
          },
          "blockedDiscounts": []
        },
        {
          "id": "cosmetics-48",
          "name": "Miscellaneous Upgrade",
          "description": "Everything else that isn't listed",
          "price": 250,
          "type": "cosmetic",
          "quantity": true,
          "discountPrices": {
            "member": 188,
            "emergency": 150,
            "business-1": 213,
            "business-2": 175,
            "business-3": 138,
            "employee": 125
          },
          "source": {
            "tab": "Cosmetics & Performance Pricing",
            "row": 48
          },
          "blockedDiscounts": []
        }
      ],
      "blockedDiscounts": []
    }
  ],
  "discounts": [
    {
      "id": "none",
      "name": "No discount",
      "percent": 0
    },
    {
      "id": "member",
      "name": "Membership discount",
      "listed": true
    },
    {
      "id": "emergency",
      "name": "Emergency Services · 40%",
      "listed": true
    },
    {
      "id": "business-1",
      "name": "Business Tier I · 15%",
      "listed": true
    },
    {
      "id": "business-2",
      "name": "Business Tier II · 30%",
      "listed": true
    },
    {
      "id": "business-3",
      "name": "Business Tier III · 45%",
      "listed": true
    },
    {
      "id": "employee",
      "name": "Rising Sun Employee · 50%",
      "listed": true
    },
    {
      "id": "custom",
      "name": "Custom discount",
      "percent": null
    }
  ]
}
$rsc_seed$::jsonb) on conflict (key) do nothing;

insert into public.rsc_documents(key,data) values ('portal',$rsc_seed${
  "version": 1,
  "handbook": [
    {
      "title": "Introduction",
      "rules": [
        "This handbook outlines the policies, expectations, responsibilities, and procedures that all Rising Sun Customs employees are required to follow, regardless of rank or position.",
        "Management reserves the right to amend this handbook as necessary. Employees are responsible for staying informed of any changes."
      ]
    },
    {
      "title": "Professional Conduct",
      "rules": [
        "Treat all customers, coworkers, and management with respect.",
        "Maintain professionalism while on duty and representing the business.",
        "Discrimination, harassment, and unnecessary hostility will not be tolerated.",
        "Do not engage in criminal activity while on duty.",
        "Follow all applicable city laws and server regulations.",
        "Do not disclose confidential company information to unauthorized individuals"
      ]
    },
    {
      "title": "Chain of Command",
      "rules": [
        "Employees must respect the established chain of command and follow reasonable instructions issued by their superiors.",
        "-Ownership-",
        "Owner",
        "Co-Owner",
        "-Management-",
        "General Manager",
        "Assistant General Manager",
        "Shop Manager",
        "-Supervision-",
        "Shop Foreman",
        "Assistant Shop Foreman",
        "-Mechanical Staff-",
        "Master Technician",
        "Senior Technician",
        "Technician",
        "Junior Technician",
        "Apprentice",
        "Employees should address concerns with their immediate supervisor before escalating them to management, unless the concern involves that supervisor."
      ]
    },
    {
      "title": "Attendance & Activity",
      "rules": [
        "Employees must complete a minimum of 3 working hours per week.",
        "Failure to meet the minimum weekly working hours may result in disciplinary action, up to and including termination.",
        "Employees who fail to fly into the city or clock in for 14 consecutive days will be removed from the company unless they are on an approved Leave of Absence (LOA).",
        "Employees must clock in before performing company services.",
        "Employees must clock out when finished working.",
        "Remaining clocked in while inactive or artificially accumulating working hours is prohibited.",
        "Extended periods of inactivity must be communicated to management.",
        "Employees requiring extended time away must submit a Leave of Absence request.",
        "Employees on an approved Leave of Absence are exempt from minimum working hour and inactivity requirements for the duration of their leave."
      ]
    },
    {
      "title": "Uniform & Appearance",
      "rules": [
        "Employees must wear an approved company uniform while on duty.",
        "Uniforms must correspond with the employee's authorized position, where applicable.",
        "Employees must maintain a professional appearance.",
        "Company uniforms may not be worn during criminal activities.",
        "Unauthorized modifications to company uniforms are prohibited."
      ]
    },
    {
      "title": "Customer Service",
      "rules": [
        "Greet customers professionally and determine what services they require.",
        "Provide accurate pricing before beginning work.",
        "Obtain customer approval before performing additional services.",
        "Do not argue with, insult, or intentionally mislead customers.",
        "Customer disputes should be escalated to a supervisor when necessary.",
        "Employees may refuse service to disruptive or threatening customers, subject to management review."
      ]
    },
    {
      "title": "Services & Procedures",
      "rules": [
        "Rising Sun Customs provides the following services:",
        "Vehicle repairs and servicing",
        "Performance upgrades",
        "Cosmetic customization",
        "Resprays and paintwork",
        "Performance tuning",
        "Custom vehicle builds",
        "Mobile repairs and roadside assistance",
        "Employees may only perform services they have been trained and authorized to provide.",
        "All work must be completed accurately and in accordance with company procedures."
      ]
    },
    {
      "title": "Pricing & Invoicing",
      "rules": [
        "All services must follow the official company Invoice Builder/Guide.",
        "Customers must be informed of the total cost before work begins.",
        "All applicable services must be properly invoiced.",
        "Unauthorized discounts, free services, and price alterations are prohibited.",
        "Employees may not bypass the company payment system for personal financial gain.",
        "Billing errors must be reported to management immediately"
      ]
    },
    {
      "title": "Commission & Compensation",
      "rules": [
        "Employee commissions are determined by rank and the current company compensation structure.",
        "Employees may only claim commission for legitimate services performed.",
        "Commission rates are subject to management approval.",
        "The maximum commission rate is 25%.",
        "Assistant General Managers and above are not eligible for service commissions.",
        "Manipulating invoices, transactions, or service records to increase earnings is prohibited."
      ]
    },
    {
      "title": "Employee Benefits",
      "rules": [
        "All active Rising Sun Customs employees are entitled to the following benefits:",
        "Employee Discount",
        "Employees receive a 75% discount on all vehicle repairs and servicing.",
        "Employee discounts do not extend to performance upgrades, cosmetic modifications, tuning, or other services unless authorized by management.",
        "Employee discounts are non-transferable and may not be extended to friends, family members, or customers.",
        "All discounted services must be properly documented and invoiced.",
        "Complimentary Meals",
        "Employees are entitled to complimentary meals during their working hours.",
        "Employees must be actively on duty to receive complimentary meals.",
        "Complimentary meals are intended for personal consumption and may not be resold or distributed to non-employees.",
        "Abuse of employee benefits may result in disciplinary action or revocation of benefit privileges."
      ]
    },
    {
      "title": "Memberships & Service Plans",
      "rules": [
        "Employees must verify a customer's membership status before providing services covered under a company membership or service plan.",
        "Membership benefits must not be extended to unauthorized individuals.",
        "Services outside the membership's coverage must be invoiced accordingly.",
        "Employees may not issue, modify, or cancel memberships without authorization.",
        "Suspected membership abuse must be reported to management."
      ]
    },
    {
      "title": "Company Property",
      "rules": [
        "Company vehicles, tools, equipment, and materials are intended for authorized business purposes.",
        "Unauthorized personal use of company property is prohibited.",
        "Company vehicles must be returned to their designated locations after use.",
        "Employees are responsible for reporting damaged, missing, or stolen company property.",
        "Company inventory may not be sold, transferred, or distributed without authorization."
      ]
    },
    {
      "title": "Mobile Repairs & Roadside Assistance",
      "rules": [
        "Employees must use authorized vehicles when responding to service calls.",
        "Customers must be informed of applicable service and callout fees.",
        "Employees must assess the safety of the surrounding area before performing repairs.",
        "Employees must not enter active crime scenes or otherwise unsafe locations.",
        "Employees may withdraw from a service call if their safety is compromised."
      ]
    },
    {
      "title": "Workplace Safety",
      "rules": [
        "Customers must not enter restricted workshop areas without authorization.",
        "Reckless driving on company premises is prohibited.",
        "Employees must not operate vehicles or equipment irresponsibly.",
        "Weapons must not be brandished on company premises except where lawfully necessary for immediate safety.",
        "Employees should contact law enforcement when a situation cannot be safely resolved."
      ]
    },
    {
      "title": "Training & Promotions",
      "rules": [
        "All employees are expected to complete the training required for their position.",
        "Promotions are based on:",
        "Activity and reliability",
        "Professionalism",
        "Mechanical knowledge",
        "Work performance",
        "Customer service",
        "Leadership capabilities",
        "Disciplinary history",
        "Length of employment alone does not guarantee a promotion. Employees must not repeatedly request promotions or pressure management for advancement"
      ]
    },
    {
      "title": "Disciplinary Action",
      "rules": [
        "Violations of company policies may result in disciplinary action, including:",
        "Verbal Warning",
        "Written Warning",
        "Final Written Warning",
        "Suspension",
        "Demotion",
        "Termination",
        "Warning Expiration",
        "Disciplinary warnings remain active for a three-month rolling period from their respective dates of issuance.",
        "Each warning expires independently, regardless of whether additional warnings are issued during that period.",
        "Expired warnings no longer count toward active disciplinary escalation but may remain documented in the employee's personnel records.",
        "The expiration of a warning does not reverse any suspension, demotion, or other disciplinary action previously issued.",
        "Management reserves the right to skip disciplinary stages depending on the severity of the violation.",
        "Theft, fraud, serious misconduct, and deliberate abuse of company systems may result in immediate termination"
      ]
    },
    {
      "title": "Resignation & Termination",
      "rules": [
        "Employees wishing to resign should notify management.",
        "Upon separation from the company, employees must return all company property and cease representing themselves as Rising Sun Customs employees.",
        "All employee benefits and privileges are revoked upon separation.",
        "Unauthorized retention or use of company assets following separation is prohibited"
      ]
    },
    {
      "title": "Discord & Communication",
      "rules": [
        "Employees must remain in the official employee Discord server throughout their employment.",
        "Employees are responsible for reading company announcements.",
        "Channels must be used for their intended purposes.",
        "Internal conversations, records, and management decisions must remain confidential.",
        "In-character and out-of-character matters must remain separate.",
        "Employee concerns and disputes must be handled through the appropriate channels."
      ]
    },
    {
      "title": "Employee Acknowledgment",
      "rules": [
        "By accepting employment at Rising Sun Customs, you acknowledge that you have read, understood, and agreed to comply with this handbook and all additional company policies.",
        "Failure to comply may result in disciplinary action, up to and including termination."
      ]
    }
  ],
  "partners": [
    {
      "name": "Pizza This",
      "tier": "2",
      "roster": "",
      "notes": "Listed in prior business deals; confirm current tier and roster."
    }
  ],
  "tiers": [
    {
      "id": "1",
      "name": "Tier I",
      "discount": 15
    },
    {
      "id": "2",
      "name": "Tier II",
      "discount": 30
    },
    {
      "id": "3",
      "name": "Tier III",
      "discount": 45
    }
  ],
  "materials": [
    {
      "name": "Iron",
      "rate": 12500
    },
    {
      "name": "Steel",
      "rate": 10000
    },
    {
      "name": "Aluminium",
      "rate": 10000
    },
    {
      "name": "Titanium",
      "rate": 10000
    },
    {
      "name": "Carbon",
      "rate": 10000
    },
    {
      "name": "Electronics",
      "rate": 10000
    },
    {
      "name": "Plastic",
      "rate": 10000
    },
    {
      "name": "Copper",
      "rate": 10000
    },
    {
      "name": "Metal Scraps",
      "rate": 10000
    },
    {
      "name": "Rubber",
      "rate": 10000
    },
    {
      "name": "Glass",
      "rate": 10000
    }
  ],
  "shop": {
    "location": "Postal 865 — corner of Innocence Boulevard & Alta Street",
    "radio": "181.93",
    "laborMin": 250,
    "laborMax": 1000,
    "uniforms": [
      {
        "name": "Male | Jacket",
        "numbers": "699"
      },
      {
        "name": "Male | Pants",
        "numbers": "363"
      },
      {
        "name": "Male | Bags/Parachutes",
        "numbers": "147 - 2 (Use only during mobile repairs)"
      }
    ],
    "pockets": [
      "Phone",
      "Management Tablet",
      "Food",
      "Water",
      "Medical Supplies"
    ],
    "locations": [
      {
        "name": "Iron | Sandy Salvage Yard",
        "location": "Barrels"
      },
      {
        "name": "Steel | Sandy Salvage Yard",
        "location": "Tool Boxes"
      },
      {
        "name": "Plastic | Sandy Salvage Yard",
        "location": "Traffic Cones"
      },
      {
        "name": "Electronics | Sandy Salvage Yard",
        "location": "Laptops"
      },
      {
        "name": "Aluminum | Sandy Salvage Yard",
        "location": "Tool Boxes"
      },
      {
        "name": "Glass | Los Santos Salvage Yard",
        "location": "Tool Boxes"
      },
      {
        "name": "Rubber | Los Santos Salvage Yard",
        "location": "Traffic Cones"
      },
      {
        "name": "Metal Scrap | Los Santos Salvage Yard",
        "location": "Barrels"
      },
      {
        "name": "Carbon | Los Santos Salvage Yard",
        "location": "Construction Lights"
      },
      {
        "name": "Titanium | Los Santos Salvage Yard",
        "location": "Jerry Cans"
      },
      {
        "name": "Copper | Los Santos Salvage Yard",
        "location": "Barrels"
      }
    ]
  },
  "sheets": {
    "id": "1qkuNw04N89ZAKFbmEl_bjxgcym9PyC12959ebmG88VI",
    "memberships": {
      "gid": "265133732",
      "range": "A4:G",
      "headers": [
        "Mechanic",
        "Customer Name",
        "Citizen ID",
        "Started",
        "Renewed",
        "Expiry",
        "Notes"
      ]
    },
    "work-logs": {
      "gid": "2014578464",
      "range": "A4:E",
      "headers": [
        "Mechanic",
        "Customer Name",
        "License Plate",
        "Date",
        "List All Work Done"
      ]
    },
    "roster": {
      "id": "1QzVYp5V6zMR4kNLyesEF44J-7YggOFb8A3LvxzrdmH0",
      "gid": "1585730618",
      "range": "A1:I",
      "headers": [
        "Rank",
        "Name",
        "Phone Number",
        "CID",
        "Discord ID",
        "Hire Date",
        "Promotion Date",
        "Strikes"
      ]
    }
  },
  "flyers": [
    {
      "id": "open",
      "name": "Open shop",
      "category": "Shop status",
      "use": "Use when the shop is open and accepting customers.",
      "image": "https://r2.fivemanage.com/JqAwMMxVg4LMQnznnlNSl/RSC/RisingSunCustomsatPostal865.png",
      "archived": false
    }
  ]
}
$rsc_seed$::jsonb) on conflict (key) do nothing;

commit;
