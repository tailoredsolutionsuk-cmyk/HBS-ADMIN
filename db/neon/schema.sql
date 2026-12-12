-- HBS Admin schema snapshot; no customer records or credentials. Auth remains in Supabase.
create schema if not exists auth;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$;
create table if not exists auth.users(id uuid primary key, email text);
comment on table auth.users is 'Identity references only. Passwords, sessions and sign-in remain in the original Supabase Auth project.';
create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
grant usage on schema auth to authenticated;
grant execute on function auth.jwt(),auth.uid(),auth.role() to authenticated;
create sequence public."page_views_id_seq" as integer increment 1 minvalue 1 maxvalue 2147483647 start 1 cache 1 no cycle;
create sequence public."orders_id_seq" as bigint increment 1 minvalue 1 maxvalue 9223372036854775807 start 1 cache 1 no cycle;
create table public."admin_assistant_conversations" ("id" uuid default gen_random_uuid() not null,"title" text default 'New conversation'::text not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."admin_assistant_messages" ("id" uuid default gen_random_uuid() not null,"conversation_id" uuid not null,"role" text not null,"content" text not null,"created_at" timestamp with time zone default now() not null);
create table public."admin_users" ("user_id" uuid not null,"email" text not null,"role" text default 'admin'::text not null,"created_at" timestamp with time zone default now() not null);
create table public."ai_edit_turns" ("id" text not null,"conversation_id" text not null,"client_id" text not null,"mode" text not null,"message" text not null,"reply" text,"summary" text,"changed_paths" text,"outcome" text not null,"created_at" timestamp with time zone default now() not null);
create table public."alert_events" ("id" text not null,"event" text not null,"title" text not null,"detail" text,"delivery" text default 'logged'::text not null,"read" boolean default false not null,"created_at" timestamp with time zone default now() not null);
create table public."alert_rules" ("event" text not null,"enabled" boolean default true not null,"webhook_url" text,"updated_at" timestamp with time zone default now() not null);
create table public."builder_generations" ("id" uuid not null,"site_id" uuid not null,"owner_id" uuid not null,"model" text not null,"prompt" text not null,"result" text,"usage" jsonb,"estimated_cost_usd" numeric,"status" text default 'pending'::text not null,"error" text,"revision" integer,"created_at" timestamp with time zone default now() not null);
create table public."builder_jobs" ("id" uuid not null,"site_id" uuid not null,"owner_id" uuid not null,"kind" text not null,"revision" integer not null,"payload" jsonb default '{}'::jsonb not null,"status" text default 'queued'::text not null,"attempts" integer default 0 not null,"polls" integer default 0 not null,"progress" text default 'Queued'::text not null,"error" text,"deployment_id" text,"commit_sha" text,"generation_id" uuid,"lease_token" uuid,"lease_until" timestamp with time zone,"available_at" timestamp with time zone default now() not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."builder_limits" ("key" text not null,"bucket" bigint not null,"hits" integer not null);
create table public."builder_metrics" ("site_id" uuid not null,"day" date default CURRENT_DATE not null,"page" text not null,"views" bigint default 0 not null);
create table public."builder_sites" ("id" uuid not null,"owner_id" uuid not null,"name" text not null,"draft" jsonb not null,"revision" integer default 0 not null,"repo_id" bigint,"repo_owner" text,"repo_name" text,"project_id" text,"published_revision" integer,"live_url" text,"pending_revision" integer,"pending_deployment" text,"lock_token" uuid,"lock_until" timestamp with time zone,"last_error" text,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null,"client_id" text,"preview_revision" integer,"preview_deployment" text,"preview_url" text,"published_deployment" text,"custom_domain" text,"domain_verified" boolean default false not null,"domain_status" jsonb);
create table public."builder_versions" ("site_id" uuid not null,"revision" integer not null,"document" jsonb not null,"label" text default 'Saved draft'::text not null,"commit_sha" text,"deployment_id" text,"deployment_state" text,"created_at" timestamp with time zone default now() not null,"preview_url" text);
create table public."checklist_items" ("id" text not null,"client_id" text,"title" text not null,"notes" text,"done" boolean default false not null,"due_date" date,"position" integer default 0 not null,"created_at" timestamp with time zone default now() not null,"completed_at" timestamp with time zone,"category" text default 'General'::text not null,"priority" text default 'medium'::text not null,"status" text default 'todo'::text not null,"assigned_to" uuid,"updated_at" timestamp with time zone default now() not null,"onboarding_project_id" uuid);
create table public."client_deploy_hooks" ("client_id" text not null,"url" text not null,"last_fired_at" timestamp with time zone,"last_status" integer,"last_error" text,"updated_by" text,"created_at" timestamp with time zone default now() not null);
create table public."client_messages" ("id" text not null,"client_id" text not null,"client_email" text not null,"subject" text not null,"body" text not null,"read" boolean default false not null,"created_at" timestamp with time zone default now() not null);
create table public."client_portal_limits" ("key" text not null,"bucket" bigint not null,"hits" integer not null);
create table public."client_portal_users" ("user_id" uuid not null,"client_id" text not null,"email" text not null,"disabled" boolean default false not null,"created_at" timestamp with time zone default now() not null,"last_seen_at" timestamp with time zone,"last_login_at" timestamp with time zone,"login_count" integer default 0 not null);
create table public."client_site_assets" ("client_id" text not null,"path" text not null,"content_type" text not null,"bytes" bytea not null,"size_bytes" integer not null,"updated_by" text,"updated_at" timestamp with time zone default now() not null);
create table public."client_site_code" ("client_id" text not null,"draft" jsonb default '{}'::jsonb not null,"published" jsonb,"draft_saved_at" timestamp with time zone,"published_at" timestamp with time zone,"updated_by" text,"published_by" text,"created_at" timestamp with time zone default now() not null);
create table public."client_site_code_versions" ("id" text not null,"client_id" text not null,"files" jsonb not null,"published_at" timestamp with time zone default now() not null,"published_by" text);
create table public."client_site_hosts" ("host" text not null,"client_id" text not null,"created_at" timestamp with time zone default now() not null);
create table public."client_sites" ("client_id" text not null,"draft" jsonb default '{}'::jsonb not null,"published" jsonb,"draft_saved_at" timestamp with time zone,"published_at" timestamp with time zone,"updated_by" text,"published_by" text,"created_at" timestamp with time zone default now() not null);
create table public."clients" ("id" text not null,"business_name" text not null,"short_name" text not null,"industry" text,"account_manager" text,"client_since" text,"email_keywords" jsonb default '[]'::jsonb not null,"allowed_emails" jsonb default '[]'::jsonb not null,"services" jsonb default '[]'::jsonb not null,"metrics" jsonb default '[]'::jsonb not null,"updates" jsonb default '[]'::jsonb not null,"next_steps" jsonb default '[]'::jsonb not null,"analytics" jsonb,"archived" boolean default false not null,"position" integer default 0 not null,"created_at" timestamp with time zone default now() not null,"trading_name" text,"slug" text,"business_type" text,"description" text,"company_number" text,"vat_number" text,"email" text,"phone" text,"whatsapp" text,"website" text,"domain" text,"address_line_1" text,"address_line_2" text,"city" text,"county" text,"postcode" text,"country" text default 'United Kingdom'::text not null,"service_radius_miles" integer,"timezone" text default 'Europe/London'::text not null,"currency" text default 'GBP'::text not null,"logo_url" text,"favicon_url" text,"primary_colour" text,"secondary_colour" text,"facebook_url" text,"instagram_url" text,"tiktok_url" text,"linkedin_url" text,"youtube_url" text,"status" text default 'active'::text not null,"source_lead_id" uuid,"crm_enabled" boolean default false not null,"bookings_enabled" boolean default false not null,"payments_enabled" boolean default false not null,"ecommerce_enabled" boolean default false not null,"blog_enabled" boolean default false not null,"seo_tools_enabled" boolean default false not null,"stripe_account_id" text,"stripe_connected" boolean default false not null,"updated_at" timestamp with time zone,"portal_enabled" boolean default false not null,"portal_email" text);
create table public."crm_activities" ("id" uuid default gen_random_uuid() not null,"entity_type" text not null,"entity_id" text not null,"action" text not null,"detail" text,"created_by" uuid not null,"created_at" timestamp with time zone default now() not null);
create table public."crm_notes" ("id" uuid default gen_random_uuid() not null,"entity_type" text not null,"entity_id" text not null,"note" text not null,"created_by" uuid not null,"created_at" timestamp with time zone default now() not null);
create table public."crm_outreach_events" ("id" uuid not null,"lead_id" uuid not null,"event_type" text not null,"method" text,"notes" text default ''::text not null,"meeting_at" timestamp with time zone,"occurred_at" timestamp with time zone default now() not null,"created_by" uuid,"voided_at" timestamp with time zone,"voided_by" uuid,"sequence_step" smallint);
create table public."crm_received_payments" ("id" uuid default gen_random_uuid() not null,"client_id" text not null,"received_on" date not null,"amount_gbp" numeric(12,2) not null,"payer_name" text not null,"payment_method" text default 'bank_transfer'::text not null,"reference" text,"description" text,"source_kind" text not null,"source_filename" text not null,"source_sha256" text not null,"created_at" timestamp with time zone default now() not null);
create table public."google_calendar_connections" ("user_id" uuid not null,"email" text not null,"access_token" text not null,"refresh_token" text not null,"expires_at" timestamp with time zone not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."google_sheets_connections" ("user_id" uuid not null,"email" text not null,"access_token" text not null,"refresh_token" text not null,"expires_at" timestamp with time zone not null,"spreadsheet_id" text not null,"sheet_name" text not null,"last_synced_at" timestamp with time zone,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."google_sheets_outreach_imports" ("id" uuid default gen_random_uuid() not null,"spreadsheet_id" text not null,"sheet_name" text not null,"source_fingerprint" text not null,"business_name" text not null,"lead_id" uuid,"disposition" text not null,"synced_at" timestamp with time zone default now() not null);
create table public."jarvis_actions" ("id" uuid default gen_random_uuid() not null,"created_by" uuid not null,"reviewed_by" uuid,"executed_by" uuid,"action_type" text not null,"status" text default 'pending_approval'::text not null,"payload" jsonb default '{}'::jsonb not null,"result" jsonb,"error_message" text,"created_at" timestamp with time zone default now() not null,"reviewed_at" timestamp with time zone,"executed_at" timestamp with time zone);
create table public."jarvis_conversation_knowledge" ("id" uuid default gen_random_uuid() not null,"conversation_id" uuid not null,"source_message_id" bigint not null,"content" text not null,"search_vector" tsvector generated always as (to_tsvector('english'::regconfig, content)) stored,"created_at" timestamp with time zone default now() not null);
create table public."jarvis_conversations" ("id" uuid default gen_random_uuid() not null,"created_by" uuid not null,"title" text default 'New conversation'::text not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."jarvis_messages" ("id" bigint generated always as identity not null,"conversation_id" uuid not null,"sender_user_id" uuid not null,"role" text not null,"content" text not null,"created_at" timestamp with time zone default now() not null);
create table public."lead_generator_profiles" ("id" text not null,"sector" text default 'Local service business'::text not null,"location" text default ''::text not null,"goal" text default 'enquiries'::text not null,"website_preference" text default 'any'::text not null,"updated_by" uuid,"updated_at" timestamp with time zone default now() not null);
create table public."leads" ("id" uuid default gen_random_uuid() not null,"name" text not null,"email" text not null,"phone" text not null,"business_name" text not null,"has_website" boolean default false not null,"website_url" text,"doing_marketing" boolean default false not null,"marketing_details" text,"help_needed" text not null,"heard_about_us" text,"created_at" timestamp with time zone default now() not null,"public_reference" text,"status" text default 'New'::text not null,"contact_name" text,"industry" text,"business_type" text,"business_description" text,"current_website" text,"services_text" text,"service_areas_text" text,"main_location" text,"service_radius_miles" integer,"project_type" jsonb default '[]'::jsonb not null,"needs_seo" boolean default false not null,"needs_bookings" boolean default false not null,"needs_payments" boolean default false not null,"needs_ecommerce" boolean default false not null,"needs_crm" boolean default false not null,"has_branding" boolean default false not null,"brand_notes" text,"main_objective" text,"current_problems" text,"extra_notes" text,"source" text default 'website'::text not null,"estimated_value" numeric,"assigned_to" text,"notes" text,"utm_source" text,"utm_medium" text,"utm_campaign" text,"utm_content" text,"utm_term" text,"referrer" text,"landing_page" text,"converted_business_id" text,"converted_at" timestamp with time zone,"updated_at" timestamp with time zone,"next_action" text,"next_action_at" timestamp with time zone,"probability" smallint default 10 not null,"lost_reason" text,"won_at" timestamp with time zone,"last_contacted_at" timestamp with time zone,"stage_changed_at" timestamp with time zone default now() not null,"builder_site_id" uuid,"builder_client_id" text,"builder_submission_id" uuid);
create table public."login_events" ("id" text not null,"kind" text not null,"identity" text,"client_id" text,"success" boolean not null,"reason" text,"ip" text,"user_agent" text,"country" text,"city" text,"device" text,"browser" text,"created_at" timestamp with time zone default now() not null);
create table public."mechanic_bookings" ("id" uuid default gen_random_uuid() not null,"public_reference" text not null,"webhook_event_id" uuid not null,"registration" text not null,"vehicle_summary" text,"provider_name" text,"fulfilment" text not null,"services" jsonb default '[]'::jsonb not null,"issue" text,"appointment_date" date not null,"appointment_window" text not null,"customer_name" text not null,"phone" text not null,"email" text not null,"address" text,"postcode" text not null,"mileage" text,"status" text default 'New'::text not null,"ai_summary" text,"webhook_received_at" timestamp with time zone default now() not null,"created_at" timestamp with time zone default now() not null);
create table public."onboarding_events" ("id" uuid default gen_random_uuid() not null,"project_id" uuid not null,"event_key" text not null,"kind" text not null,"revision" integer not null,"status" text default 'pending'::text not null,"created_at" timestamp with time zone default now() not null);
create table public."onboarding_projects" ("id" uuid not null,"client_id" text not null,"name" text not null,"service" text not null,"target_date" date,"status" text default 'collecting'::text not null,"brief" jsonb default '{}'::jsonb not null,"revision" integer default 0 not null,"review_note" text,"creation_payload" jsonb not null,"created_by" uuid not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."orders" ("id" bigint default nextval('orders_id_seq'::regclass) not null,"order_number" character varying(20) not null,"client_reference_id" uuid not null,"customer_name" character varying,"customer_email" character varying not null,"customer_phone" character varying,"product_name" text not null,"quantity" integer not null,"unit_price" numeric(10,2),"total_amount" numeric(10,2) not null,"currency" character varying(3) default 'gbp'::character varying,"status" character varying(50) default 'awaiting_payment'::character varying,"sumup_checkout_id" character varying,"sumup_transaction_id" character varying,"sumup_transaction_code" character varying,"shipping_address" jsonb,"items" jsonb,"created_at" timestamp without time zone default now(),"updated_at" timestamp without time zone default now());
create table public."outlook_calendar_connections" ("user_id" uuid not null,"email" text not null,"access_token" text not null,"refresh_token" text not null,"expires_at" timestamp with time zone not null,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."page_views" ("id" integer default nextval('page_views_id_seq'::regclass) not null,"path" text not null,"referrer" text,"visitor_hash" text,"device" text,"browser" text,"country" text,"timestamp" timestamp with time zone default now() not null,"client_id" text);
create table public."portal_access_links" ("id" text not null,"client_id" text not null,"token" text not null,"label" text,"revoked" boolean default false not null,"created_at" timestamp with time zone default now() not null,"last_used_at" timestamp with time zone,"expires_at" timestamp with time zone);
create table public."portal_accounts" ("id" uuid default gen_random_uuid() not null,"client_id" text not null,"email" text not null,"password_hash" text not null,"email_verified_at" timestamp with time zone,"created_at" timestamp with time zone default now() not null,"updated_at" timestamp with time zone default now() not null);
create table public."portal_calendar_events" ("id" text not null,"client_id" text not null,"data" jsonb not null,"updated_at" timestamp with time zone default now() not null);
create table public."portal_calendar_feeds" ("hash" text not null,"client_id" text not null,"identity" text not null,"expires_at" timestamp with time zone not null);
create table public."portal_email_codes" ("id" uuid default gen_random_uuid() not null,"email" text not null,"purpose" text not null,"code_hash" text not null,"attempts" integer default 0 not null,"consumed_at" timestamp with time zone,"expires_at" timestamp with time zone not null,"created_at" timestamp with time zone default now() not null);
create table public."portal_integrations" ("client_id" text not null,"identity" text not null,"provider" text not null,"tokens" text not null,"label" text not null,"version" text not null,"last_sync" timestamp with time zone);
create table public."portal_oauth_states" ("hash" text not null,"client_id" text not null,"identity" text not null,"provider" text not null,"verifier" text not null,"expires_at" timestamp with time zone not null);
create table public."portal_sales_deals" ("id" text not null,"client_id" text not null,"data" jsonb not null,"source" text default 'manual'::text not null,"external_stage" text default ''::text not null,"updated_at" timestamp with time zone default now() not null);
create table public."portal_workspace_profiles" ("client_id" text not null,"data" jsonb not null,"updated_at" timestamp with time zone default now() not null);
create table public."portal_workspace_records" ("id" text not null,"client_id" text not null,"kind" text not null,"data" jsonb not null,"updated_at" timestamp with time zone default now() not null);
create table public."project_activity_events" ("id" uuid default gen_random_uuid() not null,"source" text not null,"external_id" text not null,"project_name" text not null,"client_id" text,"action" text not null,"summary" text not null,"event_url" text,"commit_sha" text,"actor" text,"occurred_at" timestamp with time zone default now() not null,"created_at" timestamp with time zone default now() not null,"metadata" jsonb default '{}'::jsonb not null);
create table public."project_activity_sources" ("id" uuid default gen_random_uuid() not null,"provider" text not null,"external_key" text not null,"project_name" text not null,"client_id" text,"enabled" boolean default true not null,"webhook_id" bigint,"last_verified_at" timestamp with time zone,"last_error" text,"created_at" timestamp with time zone default now() not null);
create table public."trend_searches" ("id" uuid default gen_random_uuid() not null,"keyword" text not null,"data" jsonb not null,"created_at" timestamp with time zone default now() not null);
alter table public."page_views" add constraint "page_views_pkey" PRIMARY KEY (id);
alter table public."trend_searches" add constraint "trend_searches_pkey" PRIMARY KEY (id);
alter table public."client_messages" add constraint "client_messages_pkey" PRIMARY KEY (id);
alter table public."alert_rules" add constraint "alert_rules_pkey" PRIMARY KEY (event);
alter table public."alert_events" add constraint "alert_events_pkey" PRIMARY KEY (id);
alter table public."portal_access_links" add constraint "portal_access_links_pkey" PRIMARY KEY (id);
alter table public."portal_access_links" add constraint "portal_access_links_token_key" UNIQUE (token);
alter table public."admin_assistant_conversations" add constraint "admin_assistant_conversations_pkey" PRIMARY KEY (id);
alter table public."login_events" add constraint "login_events_pkey" PRIMARY KEY (id);
alter table public."client_site_hosts" add constraint "client_site_hosts_pkey" PRIMARY KEY (host);
alter table public."client_deploy_hooks" add constraint "client_deploy_hooks_pkey" PRIMARY KEY (client_id);
alter table public."client_site_code" add constraint "client_site_code_pkey" PRIMARY KEY (client_id);
alter table public."client_site_code_versions" add constraint "client_site_code_versions_pkey" PRIMARY KEY (id);
alter table public."client_sites" add constraint "client_sites_pkey" PRIMARY KEY (client_id);
alter table public."client_site_assets" add constraint "client_site_assets_pkey" PRIMARY KEY (client_id, path);
alter table public."ai_edit_turns" add constraint "ai_edit_turns_pkey" PRIMARY KEY (id);
alter table public."admin_assistant_messages" add constraint "admin_assistant_messages_pkey" PRIMARY KEY (id);
alter table public."admin_users" add constraint "admin_users_email_key" UNIQUE (email);
alter table public."admin_users" add constraint "admin_users_pkey" PRIMARY KEY (user_id);
alter table public."admin_users" add constraint "admin_users_role_check" CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]));
alter table public."crm_notes" add constraint "crm_notes_entity_type_check" CHECK (entity_type = ANY (ARRAY['client'::text, 'lead'::text]));
alter table public."crm_notes" add constraint "crm_notes_note_check" CHECK (char_length(note) >= 1 AND char_length(note) <= 5000);
alter table public."crm_notes" add constraint "crm_notes_pkey" PRIMARY KEY (id);
alter table public."crm_activities" add constraint "crm_activities_entity_type_check" CHECK (entity_type = ANY (ARRAY['client'::text, 'lead'::text, 'task'::text]));
alter table public."crm_activities" add constraint "crm_activities_pkey" PRIMARY KEY (id);
alter table public."mechanic_bookings" add constraint "mechanic_bookings_appointment_window_check" CHECK (appointment_window = ANY (ARRAY['Morning'::text, 'Afternoon'::text]));
alter table public."mechanic_bookings" add constraint "mechanic_bookings_fulfilment_check" CHECK (fulfilment = ANY (ARRAY['mobile'::text, 'garage'::text]));
alter table public."mechanic_bookings" add constraint "mechanic_bookings_pkey" PRIMARY KEY (id);
alter table public."mechanic_bookings" add constraint "mechanic_bookings_public_reference_key" UNIQUE (public_reference);
alter table public."mechanic_bookings" add constraint "mechanic_bookings_webhook_event_id_key" UNIQUE (webhook_event_id);
alter table public."orders" add constraint "orders_client_reference_id_key" UNIQUE (client_reference_id);
alter table public."orders" add constraint "orders_order_number_key" UNIQUE (order_number);
alter table public."orders" add constraint "orders_pkey" PRIMARY KEY (id);
alter table public."leads" add constraint "leads_builder_submission_id_key" UNIQUE (builder_submission_id);
alter table public."leads" add constraint "leads_pipeline_status" CHECK (lower(status) = ANY (ARRAY['new'::text, 'contacted'::text, 'qualified'::text, 'proposal'::text, 'won'::text, 'lost'::text]));
alter table public."leads" add constraint "leads_pkey" PRIMARY KEY (id);
alter table public."leads" add constraint "leads_probability_range" CHECK (probability >= 0 AND probability <= 100);
alter table public."builder_sites" add constraint "builder_sites_check" CHECK (repo_name IS NULL OR repo_name = ('hbs-site-'::text || id::text));
alter table public."builder_sites" add constraint "builder_sites_custom_domain_key" UNIQUE (custom_domain);
alter table public."builder_sites" add constraint "builder_sites_draft_check" CHECK (octet_length(draft::text) < 3000000);
alter table public."builder_sites" add constraint "builder_sites_pkey" PRIMARY KEY (id);
alter table public."builder_sites" add constraint "builder_sites_project_id_check" CHECK (project_id IS NULL OR (project_id <> ALL (ARRAY['prj_2jlYsvVapKcqzZEbtP9wZNNZ9fL4'::text, 'prj_wHbSMpCAieIZUl45kQNXMn2W4I5h'::text])));
alter table public."builder_sites" add constraint "builder_sites_project_id_key" UNIQUE (project_id);
alter table public."builder_sites" add constraint "builder_sites_repo_id_key" UNIQUE (repo_id);
alter table public."builder_sites" add constraint "builder_sites_repo_name_key" UNIQUE (repo_name);
alter table public."builder_sites" add constraint "builder_sites_revision_check" CHECK (revision >= 0);
alter table public."builder_versions" add constraint "builder_versions_pkey" PRIMARY KEY (site_id, revision);
alter table public."builder_limits" add constraint "builder_limits_pkey" PRIMARY KEY (key);
alter table public."builder_generations" add constraint "builder_generations_pkey" PRIMARY KEY (id);
alter table public."checklist_items" add constraint "checklist_items_pkey" PRIMARY KEY (id);
alter table public."checklist_items" add constraint "checklist_items_priority_check" CHECK (priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'urgent'::text]));
alter table public."checklist_items" add constraint "checklist_items_status_check" CHECK (status = ANY (ARRAY['todo'::text, 'in_progress'::text, 'blocked'::text, 'done'::text]));
alter table public."builder_jobs" add constraint "builder_jobs_kind_check" CHECK (kind = ANY (ARRAY['setup'::text, 'ai'::text, 'preview'::text, 'publish'::text]));
alter table public."builder_jobs" add constraint "builder_jobs_payload_check" CHECK (octet_length(payload::text) < 3000000);
alter table public."builder_jobs" add constraint "builder_jobs_pkey" PRIMARY KEY (id);
alter table public."builder_jobs" add constraint "builder_jobs_status_check" CHECK (status = ANY (ARRAY['queued'::text, 'running'::text, 'waiting'::text, 'succeeded'::text, 'failed'::text]));
alter table public."builder_metrics" add constraint "builder_metrics_page_check" CHECK (page = ANY (ARRAY['home'::text, 'about'::text, 'services'::text, 'contact'::text]));
alter table public."builder_metrics" add constraint "builder_metrics_pkey" PRIMARY KEY (site_id, day, page);
alter table public."portal_email_codes" add constraint "portal_email_codes_pkey" PRIMARY KEY (id);
alter table public."client_portal_limits" add constraint "client_portal_limits_pkey" PRIMARY KEY (key);
alter table public."clients" add constraint "clients_pkey" PRIMARY KEY (id);
alter table public."clients" add constraint "clients_portal_email_normalised" CHECK (portal_email IS NULL OR portal_email = lower(btrim(portal_email)) AND length(portal_email) >= 3 AND length(portal_email) <= 320 AND portal_email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$'::text);
alter table public."clients" add constraint "clients_portal_email_required" CHECK (NOT portal_enabled OR portal_email IS NOT NULL);
alter table public."portal_accounts" add constraint "portal_accounts_email_key" UNIQUE (email);
alter table public."portal_accounts" add constraint "portal_accounts_pkey" PRIMARY KEY (id);
alter table public."client_portal_users" add constraint "client_portal_users_login_count_check" CHECK (login_count >= 0);
alter table public."client_portal_users" add constraint "client_portal_users_pkey" PRIMARY KEY (user_id);
alter table public."lead_generator_profiles" add constraint "lead_generator_profiles_goal_check" CHECK (goal = ANY (ARRAY['website'::text, 'enquiries'::text, 'visibility'::text, 'automation'::text]));
alter table public."lead_generator_profiles" add constraint "lead_generator_profiles_id_check" CHECK (id = 'hbs'::text);
alter table public."lead_generator_profiles" add constraint "lead_generator_profiles_pkey" PRIMARY KEY (id);
alter table public."lead_generator_profiles" add constraint "lead_generator_profiles_website_preference_check" CHECK (website_preference = ANY (ARRAY['any'::text, 'missing'::text, 'present'::text]));
alter table public."onboarding_projects" add constraint "onboarding_projects_name_check" CHECK (char_length(name) >= 1 AND char_length(name) <= 160);
alter table public."onboarding_projects" add constraint "onboarding_projects_pkey" PRIMARY KEY (id);
alter table public."onboarding_projects" add constraint "onboarding_projects_revision_check" CHECK (revision >= 0);
alter table public."onboarding_projects" add constraint "onboarding_projects_service_check" CHECK (char_length(service) >= 1 AND char_length(service) <= 100);
alter table public."onboarding_projects" add constraint "onboarding_projects_status_check" CHECK (status = ANY (ARRAY['collecting'::text, 'submitted'::text, 'changes_requested'::text, 'approved'::text]));
alter table public."onboarding_events" add constraint "onboarding_events_event_key_key" UNIQUE (event_key);
alter table public."onboarding_events" add constraint "onboarding_events_pkey" PRIMARY KEY (id);
alter table public."onboarding_events" add constraint "onboarding_events_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'delivered'::text, 'failed'::text]));
alter table public."project_activity_sources" add constraint "project_activity_sources_external_key_check" CHECK (external_key = lower(external_key) AND char_length(external_key) >= 3 AND char_length(external_key) <= 240);
alter table public."project_activity_sources" add constraint "project_activity_sources_last_error_check" CHECK (last_error IS NULL OR char_length(last_error) <= 1000);
alter table public."project_activity_sources" add constraint "project_activity_sources_pkey" PRIMARY KEY (id);
alter table public."project_activity_sources" add constraint "project_activity_sources_project_name_check" CHECK (char_length(project_name) >= 1 AND char_length(project_name) <= 160);
alter table public."project_activity_sources" add constraint "project_activity_sources_provider_check" CHECK (provider = ANY (ARRAY['github'::text, 'vercel'::text]));
alter table public."project_activity_sources" add constraint "project_activity_sources_provider_external_key_key" UNIQUE (provider, external_key);
alter table public."project_activity_events" add constraint "project_activity_events_action_check" CHECK (char_length(action) >= 1 AND char_length(action) <= 80);
alter table public."project_activity_events" add constraint "project_activity_events_actor_check" CHECK (actor IS NULL OR char_length(actor) <= 320);
alter table public."project_activity_events" add constraint "project_activity_events_commit_sha_check" CHECK (commit_sha IS NULL OR commit_sha ~ '^[0-9a-fA-F]{7,64}$'::text);
alter table public."project_activity_events" add constraint "project_activity_events_event_url_check" CHECK (event_url IS NULL OR char_length(event_url) <= 2000 AND event_url ~ '^https://'::text);
alter table public."project_activity_events" add constraint "project_activity_events_external_id_check" CHECK (char_length(external_id) >= 1 AND char_length(external_id) <= 240);
alter table public."project_activity_events" add constraint "project_activity_events_metadata_check" CHECK (jsonb_typeof(metadata) = 'object'::text AND octet_length(metadata::text) <= 16384);
alter table public."project_activity_events" add constraint "project_activity_events_pkey" PRIMARY KEY (id);
alter table public."project_activity_events" add constraint "project_activity_events_project_name_check" CHECK (char_length(project_name) >= 1 AND char_length(project_name) <= 160);
alter table public."project_activity_events" add constraint "project_activity_events_source_check" CHECK (source = ANY (ARRAY['codex'::text, 'chatgpt'::text, 'github'::text, 'vercel'::text, 'portal'::text, 'builder'::text, 'manual'::text]));
alter table public."project_activity_events" add constraint "project_activity_events_source_external_id_key" UNIQUE (source, external_id);
alter table public."project_activity_events" add constraint "project_activity_events_summary_check" CHECK (char_length(summary) >= 1 AND char_length(summary) <= 1000);
alter table public."jarvis_actions" add constraint "jarvis_actions_action_type_check" CHECK (action_type = 'create_task'::text);
alter table public."jarvis_actions" add constraint "jarvis_actions_payload_check" CHECK (jsonb_typeof(payload) = 'object'::text);
alter table public."jarvis_actions" add constraint "jarvis_actions_pkey" PRIMARY KEY (id);
alter table public."jarvis_actions" add constraint "jarvis_actions_status_check" CHECK (status = ANY (ARRAY['pending_approval'::text, 'approved'::text, 'rejected'::text, 'executed'::text, 'failed'::text]));
alter table public."crm_received_payments" add constraint "crm_received_payments_amount_gbp_check" CHECK (amount_gbp > 0::numeric);
alter table public."crm_received_payments" add constraint "crm_received_payments_payment_method_check" CHECK (payment_method = 'bank_transfer'::text);
alter table public."crm_received_payments" add constraint "crm_received_payments_pkey" PRIMARY KEY (id);
alter table public."crm_received_payments" add constraint "crm_received_payments_source_kind_check" CHECK (source_kind = 'bank_credit_screenshot'::text);
alter table public."crm_received_payments" add constraint "crm_received_payments_source_sha256_check" CHECK (source_sha256 ~ '^[a-f0-9]{64}$'::text);
alter table public."crm_received_payments" add constraint "crm_received_payments_source_sha256_key" UNIQUE (source_sha256);
alter table public."outlook_calendar_connections" add constraint "outlook_calendar_connections_pkey" PRIMARY KEY (user_id);
alter table public."jarvis_conversations" add constraint "jarvis_conversations_pkey" PRIMARY KEY (id);
alter table public."jarvis_conversations" add constraint "jarvis_conversations_title_check" CHECK (char_length(title) >= 1 AND char_length(title) <= 120);
alter table public."jarvis_messages" add constraint "jarvis_messages_content_check" CHECK (char_length(content) >= 1 AND char_length(content) <= 10000);
alter table public."jarvis_messages" add constraint "jarvis_messages_id_conversation_id_key" UNIQUE (id, conversation_id);
alter table public."jarvis_messages" add constraint "jarvis_messages_pkey" PRIMARY KEY (id);
alter table public."jarvis_messages" add constraint "jarvis_messages_role_check" CHECK (role = ANY (ARRAY['user'::text, 'assistant'::text]));
alter table public."jarvis_conversation_knowledge" add constraint "jarvis_conversation_knowledge_content_check" CHECK (char_length(content) >= 1 AND char_length(content) <= 2500);
alter table public."jarvis_conversation_knowledge" add constraint "jarvis_conversation_knowledge_pkey" PRIMARY KEY (id);
alter table public."jarvis_conversation_knowledge" add constraint "jarvis_conversation_knowledge_source_message_id_key" UNIQUE (source_message_id);
alter table public."portal_sales_deals" add constraint "portal_sales_deals_pkey" PRIMARY KEY (id);
alter table public."google_sheets_connections" add constraint "google_sheets_connections_pkey" PRIMARY KEY (user_id);
alter table public."google_sheets_outreach_imports" add constraint "google_sheets_outreach_import_spreadsheet_id_source_fingerp_key" UNIQUE (spreadsheet_id, source_fingerprint);
alter table public."google_sheets_outreach_imports" add constraint "google_sheets_outreach_imports_disposition_check" CHECK (disposition = ANY (ARRAY['imported'::text, 'already_in_crm'::text]));
alter table public."google_sheets_outreach_imports" add constraint "google_sheets_outreach_imports_pkey" PRIMARY KEY (id);
alter table public."crm_outreach_events" add constraint "crm_outreach_events_check" CHECK (event_type <> 'outreach'::text OR method IS NOT NULL AND meeting_at IS NULL);
alter table public."crm_outreach_events" add constraint "crm_outreach_events_event_type_check" CHECK (event_type = ANY (ARRAY['outreach'::text, 'meeting_booked'::text, 'response_received'::text, 'sequence_stopped'::text]));
alter table public."crm_outreach_events" add constraint "crm_outreach_events_method_check" CHECK (method = ANY (ARRAY['call'::text, 'email'::text, 'whatsapp'::text, 'linkedin'::text, 'other'::text]));
alter table public."crm_outreach_events" add constraint "crm_outreach_events_notes_check" CHECK (length(notes) <= 2000);
alter table public."crm_outreach_events" add constraint "crm_outreach_events_pkey" PRIMARY KEY (id);
alter table public."crm_outreach_events" add constraint "crm_outreach_sequence_step_check" CHECK (sequence_step IS NULL OR event_type = 'outreach'::text AND (sequence_step = ANY (ARRAY[1, 3, 7])));
alter table public."google_calendar_connections" add constraint "google_calendar_connections_pkey" PRIMARY KEY (user_id);
alter table public."portal_calendar_events" add constraint "portal_calendar_events_pkey" PRIMARY KEY (id);
alter table public."portal_integrations" add constraint "portal_integrations_pkey" PRIMARY KEY (client_id, identity, provider);
alter table public."portal_oauth_states" add constraint "portal_oauth_states_pkey" PRIMARY KEY (hash);
alter table public."portal_workspace_records" add constraint "portal_workspace_records_kind_check" CHECK (kind = ANY (ARRAY['contact'::text, 'task'::text, 'campaign'::text]));
alter table public."portal_workspace_records" add constraint "portal_workspace_records_pkey" PRIMARY KEY (id);
alter table public."portal_calendar_feeds" add constraint "portal_calendar_feeds_client_id_identity_key" UNIQUE (client_id, identity);
alter table public."portal_calendar_feeds" add constraint "portal_calendar_feeds_pkey" PRIMARY KEY (hash);
alter table public."portal_workspace_profiles" add constraint "portal_workspace_profiles_pkey" PRIMARY KEY (client_id);
alter table public."admin_users" add constraint "admin_users_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."crm_notes" add constraint "crm_notes_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table public."crm_activities" add constraint "crm_activities_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table public."leads" add constraint "leads_builder_client_id_fkey" FOREIGN KEY (builder_client_id) REFERENCES clients(id);
alter table public."leads" add constraint "leads_builder_site_id_fkey" FOREIGN KEY (builder_site_id) REFERENCES builder_sites(id);
alter table public."builder_sites" add constraint "builder_sites_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public."builder_sites" add constraint "builder_sites_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table public."builder_versions" add constraint "builder_versions_site_id_fkey" FOREIGN KEY (site_id) REFERENCES builder_sites(id) ON DELETE CASCADE;
alter table public."builder_generations" add constraint "builder_generations_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table public."builder_generations" add constraint "builder_generations_site_id_fkey" FOREIGN KEY (site_id) REFERENCES builder_sites(id) ON DELETE CASCADE;
alter table public."checklist_items" add constraint "checklist_items_assigned_to_fkey" FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."checklist_items" add constraint "checklist_items_onboarding_project_id_fkey" FOREIGN KEY (onboarding_project_id) REFERENCES onboarding_projects(id);
alter table public."builder_jobs" add constraint "builder_jobs_generation_id_fkey" FOREIGN KEY (generation_id) REFERENCES builder_generations(id);
alter table public."builder_jobs" add constraint "builder_jobs_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table public."builder_jobs" add constraint "builder_jobs_site_id_fkey" FOREIGN KEY (site_id) REFERENCES builder_sites(id) ON DELETE CASCADE;
alter table public."builder_metrics" add constraint "builder_metrics_site_id_fkey" FOREIGN KEY (site_id) REFERENCES builder_sites(id) ON DELETE CASCADE;
alter table public."client_portal_users" add constraint "client_portal_users_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public."client_portal_users" add constraint "client_portal_users_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."lead_generator_profiles" add constraint "lead_generator_profiles_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."onboarding_projects" add constraint "onboarding_projects_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public."onboarding_projects" add constraint "onboarding_projects_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table public."onboarding_events" add constraint "onboarding_events_project_id_fkey" FOREIGN KEY (project_id) REFERENCES onboarding_projects(id);
alter table public."project_activity_sources" add constraint "project_activity_sources_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;
alter table public."project_activity_events" add constraint "project_activity_events_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;
alter table public."jarvis_actions" add constraint "jarvis_actions_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT;
alter table public."jarvis_actions" add constraint "jarvis_actions_executed_by_fkey" FOREIGN KEY (executed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."jarvis_actions" add constraint "jarvis_actions_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."crm_received_payments" add constraint "crm_received_payments_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT;
alter table public."outlook_calendar_connections" add constraint "outlook_calendar_connections_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."jarvis_conversations" add constraint "jarvis_conversations_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."jarvis_messages" add constraint "jarvis_messages_conversation_id_fkey" FOREIGN KEY (conversation_id) REFERENCES jarvis_conversations(id) ON DELETE CASCADE;
alter table public."jarvis_messages" add constraint "jarvis_messages_sender_user_id_fkey" FOREIGN KEY (sender_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."jarvis_conversation_knowledge" add constraint "jarvis_conversation_knowledge_conversation_id_fkey" FOREIGN KEY (conversation_id) REFERENCES jarvis_conversations(id) ON DELETE CASCADE;
alter table public."jarvis_conversation_knowledge" add constraint "jarvis_conversation_knowledge_source_message_id_conversati_fkey" FOREIGN KEY (source_message_id, conversation_id) REFERENCES jarvis_messages(id, conversation_id) ON DELETE CASCADE;
alter table public."google_sheets_connections" add constraint "google_sheets_connections_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."google_sheets_outreach_imports" add constraint "google_sheets_outreach_imports_lead_id_fkey" FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;
alter table public."crm_outreach_events" add constraint "crm_outreach_events_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."crm_outreach_events" add constraint "crm_outreach_events_lead_id_fkey" FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE RESTRICT;
alter table public."crm_outreach_events" add constraint "crm_outreach_events_voided_by_fkey" FOREIGN KEY (voided_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."google_calendar_connections" add constraint "google_calendar_connections_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."portal_workspace_records" add constraint "portal_workspace_records_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public."portal_workspace_profiles" add constraint "portal_workspace_profiles_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id);
CREATE INDEX builder_jobs_generation_idx ON public.builder_jobs USING btree (generation_id);
CREATE INDEX ai_edit_turns_conversation_idx ON public.ai_edit_turns USING btree (conversation_id, created_at);
CREATE INDEX login_events_ip_idx ON public.login_events USING btree (ip, success, created_at DESC);
CREATE INDEX portal_sales_client_idx ON public.portal_sales_deals USING btree (client_id, updated_at DESC);
CREATE INDEX builder_generations_site_idx ON public.builder_generations USING btree (site_id, created_at DESC);
CREATE INDEX alert_events_created_idx ON public.alert_events USING btree (created_at DESC);
CREATE INDEX builder_jobs_due_idx ON public.builder_jobs USING btree (available_at) WHERE (status = ANY (ARRAY['queued'::text, 'running'::text, 'waiting'::text]));
CREATE INDEX leads_builder_client_idx ON public.leads USING btree (builder_client_id);
CREATE INDEX jarvis_messages_sender_idx ON public.jarvis_messages USING btree (sender_user_id);
CREATE INDEX crm_activities_created_by_idx ON public.crm_activities USING btree (created_by);
CREATE INDEX project_activity_time_idx ON public.project_activity_events USING btree (occurred_at DESC);
CREATE INDEX onboarding_events_project_idx ON public.onboarding_events USING btree (project_id);
CREATE INDEX checklist_items_assigned_to_idx ON public.checklist_items USING btree (assigned_to);
CREATE INDEX crm_outreach_events_period_idx ON public.crm_outreach_events USING btree (occurred_at DESC) WHERE (voided_at IS NULL);
CREATE INDEX client_portal_users_client_idx ON public.client_portal_users USING btree (client_id);
CREATE INDEX google_sheets_outreach_imports_lead_idx ON public.google_sheets_outreach_imports USING btree (lead_id) WHERE (lead_id IS NOT NULL);
CREATE INDEX jarvis_actions_reviewed_by_idx ON public.jarvis_actions USING btree (reviewed_by);
CREATE INDEX builder_sites_client_idx ON public.builder_sites USING btree (client_id);
CREATE INDEX leads_open_follow_up_idx ON public.leads USING btree (next_action_at) WHERE (lower(status) = ANY (ARRAY['new'::text, 'contacted'::text, 'qualified'::text, 'proposal'::text]));
CREATE INDEX crm_notes_created_by_idx ON public.crm_notes USING btree (created_by);
CREATE INDEX portal_accounts_client_idx ON public.portal_accounts USING btree (client_id);
CREATE INDEX admin_assistant_messages_conversation_idx ON public.admin_assistant_messages USING btree (conversation_id, created_at);
CREATE INDEX checklist_client_idx ON public.checklist_items USING btree (client_id);
CREATE INDEX mechanic_bookings_created_at_idx ON public.mechanic_bookings USING btree (created_at DESC);
CREATE INDEX page_views_client_idx ON public.page_views USING btree (client_id, "timestamp" DESC);
CREATE INDEX onboarding_projects_created_by_idx ON public.onboarding_projects USING btree (created_by);
CREATE INDEX builder_generations_owner_idx ON public.builder_generations USING btree (owner_id);
CREATE INDEX jarvis_actions_status_created_idx ON public.jarvis_actions USING btree (status, created_at DESC);
CREATE INDEX checklist_items_due_idx ON public.checklist_items USING btree (done, due_date);
CREATE UNIQUE INDEX clients_portal_email_unique ON public.clients USING btree (lower(portal_email)) WHERE (portal_enabled AND (portal_email IS NOT NULL));
CREATE INDEX builder_jobs_owner_idx ON public.builder_jobs USING btree (owner_id, created_at DESC);
CREATE INDEX jarvis_conversations_owner_updated_idx ON public.jarvis_conversations USING btree (created_by, updated_at DESC);
CREATE UNIQUE INDEX leads_reference_idx ON public.leads USING btree (public_reference) WHERE (public_reference IS NOT NULL);
CREATE UNIQUE INDEX crm_outreach_sequence_step_idx ON public.crm_outreach_events USING btree (lead_id, sequence_step) WHERE ((sequence_step IS NOT NULL) AND (voided_at IS NULL));
CREATE INDEX jarvis_knowledge_source_conversation_idx ON public.jarvis_conversation_knowledge USING btree (source_message_id, conversation_id);
CREATE INDEX portal_email_codes_lookup_idx ON public.portal_email_codes USING btree (email, purpose, created_at DESC);
CREATE INDEX jarvis_knowledge_search_idx ON public.jarvis_conversation_knowledge USING gin (search_vector);
CREATE INDEX leads_status_idx ON public.leads USING btree (status, created_at DESC);
CREATE INDEX jarvis_actions_created_by_idx ON public.jarvis_actions USING btree (created_by, created_at DESC);
CREATE INDEX builder_sites_owner_idx ON public.builder_sites USING btree (owner_id, updated_at DESC);
CREATE INDEX idx_orders_created_at ON public.orders USING btree (created_at DESC);
CREATE INDEX trend_searches_created_at_idx ON public.trend_searches USING btree (created_at DESC);
CREATE INDEX idx_orders_email ON public.orders USING btree (customer_email);
CREATE INDEX portal_events_client_idx ON public.portal_calendar_events USING btree (client_id);
CREATE INDEX crm_outreach_events_voided_by_idx ON public.crm_outreach_events USING btree (voided_by);
CREATE INDEX jarvis_actions_executed_by_idx ON public.jarvis_actions USING btree (executed_by);
CREATE INDEX crm_activities_entity_idx ON public.crm_activities USING btree (entity_type, entity_id, created_at DESC);
CREATE INDEX crm_outreach_events_created_by_idx ON public.crm_outreach_events USING btree (created_by);
CREATE INDEX onboarding_projects_client_created_idx ON public.onboarding_projects USING btree (client_id, created_at DESC);
CREATE INDEX crm_notes_entity_idx ON public.crm_notes USING btree (entity_type, entity_id, created_at DESC);
CREATE UNIQUE INDEX builder_one_active_job ON public.builder_jobs USING btree (site_id) WHERE (status = ANY (ARRAY['queued'::text, 'running'::text, 'waiting'::text]));
CREATE INDEX crm_received_payments_client_date_idx ON public.crm_received_payments USING btree (client_id, received_on DESC);
CREATE INDEX idx_orders_status ON public.orders USING btree (status);
CREATE INDEX leads_builder_site_idx ON public.leads USING btree (builder_site_id, created_at DESC);
CREATE INDEX mechanic_bookings_status_idx ON public.mechanic_bookings USING btree (status);
CREATE INDEX project_activity_client_time_idx ON public.project_activity_events USING btree (client_id, occurred_at DESC);
CREATE INDEX leads_pipeline_updated_idx ON public.leads USING btree (status, updated_at DESC);
CREATE INDEX ai_edit_turns_client_idx ON public.ai_edit_turns USING btree (client_id, created_at DESC);
CREATE INDEX portal_workspace_records_owner_idx ON public.portal_workspace_records USING btree (client_id, kind, updated_at DESC);
CREATE INDEX jarvis_knowledge_conversation_created_idx ON public.jarvis_conversation_knowledge USING btree (conversation_id, created_at DESC);
CREATE INDEX login_events_created_idx ON public.login_events USING btree (created_at DESC);
CREATE INDEX crm_outreach_events_lead_idx ON public.crm_outreach_events USING btree (lead_id, occurred_at DESC) WHERE (voided_at IS NULL);
CREATE INDEX leads_created_at_idx ON public.leads USING btree (created_at DESC);
CREATE UNIQUE INDEX idx_orders_sumup_checkout ON public.orders USING btree (sumup_checkout_id) WHERE (sumup_checkout_id IS NOT NULL);
CREATE INDEX checklist_items_onboarding_idx ON public.checklist_items USING btree (onboarding_project_id) WHERE (onboarding_project_id IS NOT NULL);
CREATE INDEX admin_assistant_conversations_updated_idx ON public.admin_assistant_conversations USING btree (updated_at DESC);
CREATE INDEX checklist_items_open_due_idx ON public.checklist_items USING btree (done, due_date, priority, "position");
CREATE INDEX idx_site_code_versions_client ON public.client_site_code_versions USING btree (client_id, published_at DESC);
CREATE UNIQUE INDEX crm_outreach_events_booking_idx ON public.crm_outreach_events USING btree (lead_id) WHERE ((event_type = 'meeting_booked'::text) AND (voided_at IS NULL));
CREATE INDEX jarvis_messages_conversation_id_idx ON public.jarvis_messages USING btree (conversation_id, id DESC);
CREATE INDEX page_views_timestamp_idx ON public.page_views USING btree ("timestamp" DESC);
CREATE OR REPLACE FUNCTION public.builder_rate_limit(p_key text, p_limit integer, p_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare current_bucket bigint := floor(extract(epoch from now()) / p_seconds); total integer;
begin
 insert into public.builder_limits(key,bucket,hits) values(p_key,current_bucket,1)
 on conflict(key) do update set bucket=excluded.bucket,
 hits=case when public.builder_limits.bucket=excluded.bucket then public.builder_limits.hits+1 else 1 end
 returning hits into total;
 return total <= p_limit;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.onboarding_mutate(p_action text, p_id uuid, p_actor uuid, p_payload jsonb, p_revision integer DEFAULT NULL::integer)
 RETURNS onboarding_projects
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_project public.onboarding_projects;
  v_role text;
  v_client text;
  v_title text;
  v_step text;
  v_position integer := 0;
  v_brief jsonb;
begin
  select role into v_role from public.admin_users where user_id = p_actor;
  if p_action = 'create' then
    if v_role is null or v_role not in ('owner','admin','editor') then
      raise exception 'ONBOARDING_FORBIDDEN' using errcode = '42501';
    end if;
    if not exists(select 1 from public.clients where id = p_payload->>'client_id' and archived = false) then
      raise exception 'ONBOARDING_CLIENT_UNAVAILABLE' using errcode = 'P0002';
    end if;
    -- Serialize creation retries using the stable request ID.
    perform pg_advisory_xact_lock(hashtextextended(p_id::text, 0));
    select * into v_project from public.onboarding_projects where id = p_id;
    if found then
      if v_project.creation_payload <> p_payload or v_project.created_by <> p_actor then
        raise exception 'ONBOARDING_CONFLICT' using errcode = '40001';
      end if;
      return v_project;
    end if;
    insert into public.onboarding_projects(id,client_id,name,service,target_date,creation_payload,created_by)
    values(p_id,p_payload->>'client_id',p_payload->>'name',p_payload->>'service',
      nullif(p_payload->>'target_date','')::date,p_payload,p_actor) returning * into v_project;
    for v_step, v_title in select * from (values
      ('brief','Collect client brief'),('assets','Collect brand assets and content'),
      ('review','Review and approve brief'),('access','Confirm domain and integration access'),
      ('build','Create website and preview'),('qa','Complete quality and analytics checks'),
      ('approval','Obtain client website approval'),('launch','Approve and launch website')
    ) as steps(step,title) loop
      insert into public.checklist_items(id,client_id,title,category,status,priority,position,onboarding_project_id,due_date)
      values('onboarding:'||p_id::text||':'||v_step,v_project.client_id,
        v_project.name||' — '||v_title,'Onboarding','todo','medium',v_position,p_id,
        case when v_step = 'launch' then v_project.target_date else null end);
      v_position := v_position + 1;
    end loop;
  else
    select * into v_project from public.onboarding_projects where id = p_id for update;
    if not found then raise exception 'ONBOARDING_NOT_FOUND' using errcode = 'P0002'; end if;
    if p_action in ('save','submit') then
      select c.id into v_client from public.client_portal_users m
        join public.clients c on c.id = m.client_id
        where m.user_id = p_actor and not m.disabled and c.portal_enabled and not c.archived
          -- Supplied only by the server after auth.getUser(), never from client input.
          and lower(trim(c.portal_email)) = lower(trim(p_payload->>'authenticated_email'))
          and c.id = v_project.client_id;
      if v_client is null then raise exception 'ONBOARDING_FORBIDDEN' using errcode = '42501'; end if;
    elsif p_action in ('approve','request_changes') then
      if v_role is null or v_role not in ('owner','admin') then
        raise exception 'ONBOARDING_FORBIDDEN' using errcode = '42501';
      end if;
    else raise exception 'ONBOARDING_INVALID_ACTION' using errcode = '22023';
    end if;
    if p_revision is null or v_project.revision <> p_revision then
      raise exception 'ONBOARDING_CONFLICT' using errcode = '40001';
    end if;
    if p_action in ('save','submit') then
      if v_project.status not in ('collecting','changes_requested') then
        raise exception 'ONBOARDING_CONFLICT' using errcode = '40001';
      end if;
      v_brief := p_payload->'brief';
      if v_brief is null or jsonb_typeof(v_brief) <> 'object' or octet_length(v_brief::text) > 100000 then
        raise exception 'ONBOARDING_INVALID_BRIEF' using errcode = '22023';
      end if;
      if p_action = 'submit' and (
        coalesce(length(trim(v_brief->>'business')),0) = 0 or
        coalesce(length(trim(v_brief->>'audience')),0) = 0 or
        coalesce(length(trim(v_brief->>'goals')),0) = 0 or
        coalesce(length(trim(v_brief->>'pages')),0) = 0
      ) then raise exception 'ONBOARDING_INCOMPLETE_BRIEF' using errcode = '22023'; end if;
      update public.onboarding_projects set brief = v_brief,
        status = case when p_action = 'submit' then 'submitted' else status end,
        revision = revision + 1, updated_at = now() where id = p_id returning * into v_project;
      if p_action = 'submit' then
        update public.checklist_items set done=true,status='done',completed_at=now(),updated_at=now()
        where id='onboarding:'||p_id::text||':brief';
      end if;
    else
      if v_project.status <> 'submitted' then
        raise exception 'ONBOARDING_CONFLICT' using errcode = '40001';
      end if;
      if p_action = 'request_changes' and coalesce(length(trim(p_payload->>'note')),0) = 0 then
        raise exception 'ONBOARDING_REVIEW_NOTE_REQUIRED' using errcode = '22023';
      end if;
      update public.onboarding_projects set
        status = case when p_action = 'approve' then 'approved' else 'changes_requested' end,
        review_note = left(p_payload->>'note',4000),revision=revision+1,updated_at=now()
        where id=p_id returning * into v_project;
      update public.checklist_items set done=(p_action='approve'),
        status=case when p_action='approve' then 'done' else 'todo' end,
        completed_at=case when p_action='approve' then now() else null end,updated_at=now()
        where id='onboarding:'||p_id::text||':review';
      if p_action='request_changes' then
        update public.checklist_items set done=false,status='todo',completed_at=null,updated_at=now()
          where id='onboarding:'||p_id::text||':brief';
      end if;
    end if;
  end if;
  if p_action <> 'save' then
    insert into public.onboarding_events(project_id,event_key,kind,revision)
      values(p_id,p_id::text||':'||v_project.revision::text||':'||p_action,p_action,v_project.revision);
    insert into public.crm_activities(entity_type,entity_id,action,detail,created_by)
      values('client',v_project.client_id,'onboarding_'||p_action,v_project.name||' — '||v_project.status,p_actor);
  end if;
  return v_project;
end $function$
;
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.builder_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if TG_OP = 'INSERT' then
   insert into public.builder_versions(site_id,revision,document,label) values (NEW.id,NEW.revision,NEW.draft,'Initial website');
 elsif NEW.revision <> OLD.revision then
   if NEW.revision <> OLD.revision + 1 then raise exception 'Invalid revision'; end if;
   insert into public.builder_versions(site_id,revision,document) values (NEW.id,NEW.revision,NEW.draft);
 end if;
 return NEW;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.convert_lead_to_client(p_lead_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_lead public.leads%rowtype;
  v_client_id text;
begin
  if not exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
      and role in ('owner', 'admin', 'editor')
  ) then
    raise exception 'ADMIN_ACCESS_REQUIRED' using errcode = '42501';
  end if;

  select *
  into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'LEAD_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_lead.converted_business_id is not null then
    return v_lead.converted_business_id;
  end if;

  v_client_id := 'client-' || gen_random_uuid()::text;

  insert into public.clients (
    id, business_name, short_name, email, phone, website, domain, industry,
    account_manager, description, source_lead_id, status, crm_enabled, updated_at
  )
  values (
    v_client_id,
    v_lead.business_name,
    v_lead.business_name,
    nullif(v_lead.email, ''),
    nullif(v_lead.phone, ''),
    coalesce(nullif(v_lead.current_website, ''), nullif(v_lead.website_url, '')),
    nullif(regexp_replace(coalesce(nullif(v_lead.current_website, ''), nullif(v_lead.website_url, '')), '^https?://(www\.)?|/.*$', '', 'gi'), ''),
    v_lead.industry,
    v_lead.assigned_to,
    coalesce(v_lead.business_description, v_lead.help_needed),
    v_lead.id,
    'active',
    true,
    now()
  );

  update public.leads
  set status = 'Won',
      probability = 100,
      won_at = coalesce(won_at, now()),
      converted_business_id = v_client_id,
      converted_at = now(),
      stage_changed_at = now(),
      updated_at = now()
  where id = p_lead_id;

  return v_client_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.builder_claim_job(p_token uuid, p_owner uuid DEFAULT NULL::uuid)
 RETURNS SETOF builder_jobs
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 -- A crashed AI call is NOT repeated: it may already have incurred a charge.
 update public.builder_jobs set status='failed',progress='Needs attention',error='Worker stopped. Your draft is safe. Review history before retrying.',lease_token=null,lease_until=null
 where status='running' and lease_until < now() and (kind='ai' or attempts >= 3)
 and (p_owner is null or owner_id=p_owner);
 return query
 update public.builder_jobs set status='running',lease_token=p_token,lease_until=now()+interval '6 minutes',
 attempts=attempts+case when status='waiting' then 0 else 1 end,updated_at=now()
 where id=(select id from public.builder_jobs
   where ((status in ('queued','waiting') and available_at<=now()) or (status='running' and lease_until<now()))
   and (p_owner is null or owner_id=p_owner)
   order by available_at,created_at for update skip locked limit 1)
 returning *;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.builder_count_view(p_site uuid, p_page text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 insert into public.builder_metrics(site_id,day,page,views) values(p_site,current_date,p_page,1)
 on conflict(site_id,day,page) do update set views=public.builder_metrics.views+1;
$function$
;
CREATE OR REPLACE FUNCTION public.client_portal_rate_limit(p_key text, p_limit integer, p_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare current_bucket bigint := floor(extract(epoch from now()) / p_seconds); total integer;
begin
  if p_limit < 1 or p_seconds < 1 then return false; end if;
  insert into public.client_portal_limits(key,bucket,hits) values(p_key,current_bucket,1)
  on conflict(key) do update set bucket=excluded.bucket,
    hits=case when public.client_portal_limits.bucket=excluded.bucket then public.client_portal_limits.hits+1 else 1 end
  returning hits into total;
  return total <= p_limit;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.protect_client_portal_access()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (new.portal_enabled is distinct from old.portal_enabled
      or new.portal_email is distinct from old.portal_email)
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Portal access must be changed through the protected admin endpoint';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.record_client_portal_login(p_user_id uuid, p_client_id text, p_email text, p_event_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_now timestamptz := now();
begin
  insert into public.client_portal_users(user_id, client_id, email, disabled, last_login_at, last_seen_at, login_count)
  values(p_user_id, p_client_id, p_email, false, v_now, v_now, 1)
  on conflict(user_id) do update set
    client_id = excluded.client_id,
    email = excluded.email,
    disabled = false,
    last_login_at = v_now,
    last_seen_at = v_now,
    login_count = public.client_portal_users.login_count + 1;
  insert into public.project_activity_events(source, external_id, project_name, client_id, action, summary, actor, occurred_at)
  values('portal', 'login:' || p_event_id::text, 'Client portal', p_client_id, 'client_login', 'Client signed in to the portal', p_email, v_now);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.crm_validate_outreach_sequence()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare started timestamptz; next_step integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.lead_id::text,0));
  if new.sequence_step is null or exists(select 1 from public.crm_outreach_events where id=new.id) then return new; end if;
  select min(occurred_at) into started from public.crm_outreach_events where lead_id=new.lead_id and event_type='outreach' and voided_at is null;
  if started is null or now() >= started + interval '14 days'
    or exists(select 1 from public.crm_outreach_events where lead_id=new.lead_id and voided_at is null and sequence_step=7)
    or exists(select 1 from public.crm_outreach_events where lead_id=new.lead_id and voided_at is null and event_type in ('meeting_booked','response_received','sequence_stopped'))
    or exists(select 1 from public.leads where id=new.lead_id and status in ('Won','Lost'))
    then raise exception using errcode='P0001',message='SEQUENCE_CLOSED'; end if;
  if exists(select 1 from public.crm_outreach_events where lead_id=new.lead_id and sequence_step=new.sequence_step and voided_at is null)
    then raise exception using errcode='23505',message='FOLLOW_UP_ALREADY_LOGGED'; end if;
  select min(day) into next_step from unnest(array[1,3,7]) day
    where not exists(select 1 from public.crm_outreach_events where lead_id=new.lead_id and sequence_step=day and voided_at is null);
  if new.sequence_step <> next_step or now() < started + make_interval(days=>new.sequence_step::integer)
    then raise exception using errcode='P0001',message='FOLLOW_UP_NOT_DUE'; end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.crm_outreach_dashboard(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with active as (
    select * from public.crm_outreach_events where voided_at is null
  ), period_events as (
    select * from active where p_since is null or occurred_at >= p_since
  ), grouped as (
    select lead_id,count(*) filter(where event_type='outreach') as attempts,
      bool_or(event_type='meeting_booked') as booked,
      min(occurred_at) filter(where event_type='outreach') as first_outreach_at,
      max(occurred_at) filter(where event_type='outreach') as last_outreach_at
    from active group by lead_id
  )
  select jsonb_build_object(
    'totals',jsonb_build_object(
      'outreaches',(select count(*) from period_events where event_type='outreach'),
      'contactedLeads',(select count(distinct lead_id) from period_events where event_type='outreach'),
      'meetingsBooked',(select count(distinct lead_id) from period_events where event_type='meeting_booked')
    ),
    'byMethod',coalesce((select jsonb_object_agg(method,n) from (
      select method,count(*) as n from period_events where event_type='outreach' group by method
    ) m),'{}'::jsonb),
    'leadStats',coalesce((select jsonb_agg(jsonb_build_object(
      'leadId',g.lead_id,'attempts',g.attempts,'meetingBooked',g.booked,'lastOutreachAt',g.last_outreach_at,
      'firstOutreachAt',g.first_outreach_at,
      'finalFollowUpAt',(select occurred_at from active where lead_id=g.lead_id and sequence_step=7 limit 1),
      'firstMethod',(select method from active where lead_id=g.lead_id and event_type='outreach' order by occurred_at,id limit 1),
      'sequenceSteps',coalesce((select jsonb_agg(sequence_step order by sequence_step) from active where lead_id=g.lead_id and sequence_step is not null),'[]'::jsonb),
      'sequenceStatus',(select event_type from active where lead_id=g.lead_id and event_type in ('response_received','sequence_stopped') order by occurred_at desc,id desc limit 1),
      'bookingId',b.id,'bookingCreatedBy',b.created_by,'meetingAt',b.meeting_at,
      'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.occurred_at desc,h.id desc) from (
        select id,event_type,method,notes,meeting_at,occurred_at,created_by,sequence_step from active
        where lead_id=g.lead_id order by occurred_at desc,id desc limit 5
      ) h),'[]'::jsonb)
    )) from grouped g left join active b on b.lead_id=g.lead_id and b.event_type='meeting_booked'),'[]'::jsonb)
  );
$function$
;
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER builder_snapshot AFTER INSERT OR UPDATE ON builder_sites FOR EACH ROW EXECUTE FUNCTION builder_snapshot();
CREATE TRIGGER protect_client_portal_access BEFORE UPDATE OF portal_enabled, portal_email ON clients FOR EACH ROW EXECUTE FUNCTION protect_client_portal_access();
CREATE TRIGGER crm_validate_outreach_sequence BEFORE INSERT ON crm_outreach_events FOR EACH ROW EXECUTE FUNCTION crm_validate_outreach_sequence();
alter table public."admin_assistant_conversations" enable row level security;
alter table public."admin_assistant_messages" enable row level security;
alter table public."admin_users" enable row level security;
alter table public."ai_edit_turns" enable row level security;
alter table public."alert_events" enable row level security;
alter table public."alert_rules" enable row level security;
alter table public."builder_generations" enable row level security;
alter table public."builder_jobs" enable row level security;
alter table public."builder_limits" enable row level security;
alter table public."builder_metrics" enable row level security;
alter table public."builder_sites" enable row level security;
alter table public."builder_versions" enable row level security;
alter table public."checklist_items" enable row level security;
alter table public."client_deploy_hooks" enable row level security;
alter table public."client_messages" enable row level security;
alter table public."client_portal_limits" enable row level security;
alter table public."client_portal_users" enable row level security;
alter table public."client_site_assets" enable row level security;
alter table public."client_site_code" enable row level security;
alter table public."client_site_code_versions" enable row level security;
alter table public."client_site_hosts" enable row level security;
alter table public."client_sites" enable row level security;
alter table public."clients" enable row level security;
alter table public."crm_activities" enable row level security;
alter table public."crm_notes" enable row level security;
alter table public."crm_outreach_events" enable row level security;
alter table public."crm_received_payments" enable row level security;
alter table public."google_calendar_connections" enable row level security;
alter table public."google_sheets_connections" enable row level security;
alter table public."google_sheets_outreach_imports" enable row level security;
alter table public."jarvis_actions" enable row level security;
alter table public."jarvis_conversation_knowledge" enable row level security;
alter table public."jarvis_conversations" enable row level security;
alter table public."jarvis_messages" enable row level security;
alter table public."lead_generator_profiles" enable row level security;
alter table public."leads" enable row level security;
alter table public."login_events" enable row level security;
alter table public."mechanic_bookings" enable row level security;
alter table public."onboarding_events" enable row level security;
alter table public."onboarding_projects" enable row level security;
alter table public."orders" enable row level security;
alter table public."outlook_calendar_connections" enable row level security;
alter table public."page_views" enable row level security;
alter table public."portal_access_links" enable row level security;
alter table public."portal_accounts" enable row level security;
alter table public."portal_calendar_events" enable row level security;
alter table public."portal_calendar_feeds" enable row level security;
alter table public."portal_email_codes" enable row level security;
alter table public."portal_integrations" enable row level security;
alter table public."portal_oauth_states" enable row level security;
alter table public."portal_sales_deals" enable row level security;
alter table public."portal_workspace_profiles" enable row level security;
alter table public."portal_workspace_records" enable row level security;
alter table public."project_activity_events" enable row level security;
alter table public."project_activity_sources" enable row level security;
alter table public."trend_searches" enable row level security;
create policy "Admins can view their own access record" on public."admin_users" as PERMISSIVE for SELECT to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id));
create policy "Admins can view client records" on public."clients" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Admins can view page views" on public."page_views" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Admins can view alert events" on public."alert_events" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Admins can view leads" on public."leads" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Admins can view tasks" on public."checklist_items" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Editors can create clients" on public."clients" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Editors can update clients" on public."clients" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))) with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Admins can delete clients" on public."clients" as PERMISSIVE for DELETE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));
create policy "Admins can view CRM notes" on public."crm_notes" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "JARVIS conversation knowledge read" on public."jarvis_conversation_knowledge" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM jarvis_conversations c
  WHERE ((c.id = jarvis_conversation_knowledge.conversation_id) AND (c.created_by = ( SELECT auth.uid() AS uid))))));
create policy "JARVIS conversation knowledge append" on public."jarvis_conversation_knowledge" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM (jarvis_conversations c
     JOIN jarvis_messages m ON (((m.id = jarvis_conversation_knowledge.source_message_id) AND (m.conversation_id = c.id) AND (m.role = 'user'::text))))
  WHERE ((c.id = m.conversation_id) AND (c.created_by = ( SELECT auth.uid() AS uid))))));
create policy "Admins can view CRM activities" on public."crm_activities" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text]))))));
create policy "Editors can create CRM activities" on public."crm_activities" as PERMISSIVE for INSERT to "authenticated" with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "Editors can create leads" on public."leads" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Editors can update leads" on public."leads" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))) with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Admins can delete leads" on public."leads" as PERMISSIVE for DELETE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));
create policy "Editors can create tasks" on public."checklist_items" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Editors can update tasks" on public."checklist_items" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))) with check ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "Admins can delete tasks" on public."checklist_items" as PERMISSIVE for DELETE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));
create policy "Editors can create CRM notes" on public."crm_notes" as PERMISSIVE for INSERT to "authenticated" with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "Editors can update CRM notes" on public."crm_notes" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))) with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "Admins can delete CRM notes" on public."crm_notes" as PERMISSIVE for DELETE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users au
  WHERE ((au.user_id = ( SELECT auth.uid() AS uid)) AND (au.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));
create policy "Portal users can read own membership" on public."client_portal_users" as PERMISSIVE for SELECT to "authenticated" using (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT disabled)));
create policy "Portal users can view own client" on public."clients" as PERMISSIVE for SELECT to "authenticated" using ((portal_enabled AND (NOT archived) AND (portal_email = ( SELECT (auth.jwt() ->> 'email'::text))) AND (EXISTS ( SELECT 1
   FROM client_portal_users cpu
  WHERE ((cpu.user_id = ( SELECT auth.uid() AS uid)) AND (cpu.client_id = clients.id) AND (cpu.email = clients.portal_email) AND (NOT cpu.disabled))))));
create policy "Portal users can view own tasks" on public."checklist_items" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM (client_portal_users cpu
     JOIN clients c ON ((c.id = cpu.client_id)))
  WHERE ((cpu.user_id = ( SELECT auth.uid() AS uid)) AND (cpu.client_id = checklist_items.client_id) AND (cpu.email = c.portal_email) AND (NOT cpu.disabled) AND c.portal_enabled AND (NOT c.archived) AND (c.portal_email = ( SELECT (auth.jwt() ->> 'email'::text)))))));
create policy "Portal users can view own messages" on public."client_messages" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM (client_portal_users cpu
     JOIN clients c ON ((c.id = cpu.client_id)))
  WHERE ((cpu.user_id = ( SELECT auth.uid() AS uid)) AND (cpu.client_id = client_messages.client_id) AND (cpu.email = c.portal_email) AND (NOT cpu.disabled) AND c.portal_enabled AND (NOT c.archived) AND (c.portal_email = ( SELECT (auth.jwt() ->> 'email'::text)))))));
create policy "Portal users can view own site" on public."client_sites" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM (client_portal_users cpu
     JOIN clients c ON ((c.id = cpu.client_id)))
  WHERE ((cpu.user_id = ( SELECT auth.uid() AS uid)) AND (cpu.client_id = client_sites.client_id) AND (cpu.email = c.portal_email) AND (NOT cpu.disabled) AND c.portal_enabled AND (NOT c.archived) AND (c.portal_email = ( SELECT (auth.jwt() ->> 'email'::text)))))));
create policy "Portal users can view own analytics" on public."page_views" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM (client_portal_users cpu
     JOIN clients c ON ((c.id = cpu.client_id)))
  WHERE ((cpu.user_id = ( SELECT auth.uid() AS uid)) AND (cpu.client_id = page_views.client_id) AND (cpu.email = c.portal_email) AND (NOT cpu.disabled) AND c.portal_enabled AND (NOT c.archived) AND (c.portal_email = ( SELECT (auth.jwt() ->> 'email'::text)))))));
create policy "Service role manages project activity" on public."project_activity_events" as PERMISSIVE for ALL to "service_role" using (true) with check (true);
create policy "Service role manages project activity sources" on public."project_activity_sources" as PERMISSIVE for ALL to "service_role" using (true) with check (true);
create policy "JARVIS admins can view actions" on public."jarvis_actions" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text]))))));
create policy "JARVIS admins can propose actions" on public."jarvis_actions" as PERMISSIVE for INSERT to "authenticated" with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "JARVIS owners can review actions" on public."jarvis_actions" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text])))))) with check ((EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));
create policy "JARVIS conversation owner reads" on public."jarvis_conversations" as PERMISSIVE for SELECT to "authenticated" using (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "JARVIS conversation owner creates" on public."jarvis_conversations" as PERMISSIVE for INSERT to "authenticated" with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM admin_users
  WHERE ((admin_users.user_id = ( SELECT auth.uid() AS uid)) AND (admin_users.role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text])))))));
create policy "JARVIS conversation owner updates" on public."jarvis_conversations" as PERMISSIVE for UPDATE to "authenticated" using ((created_by = ( SELECT auth.uid() AS uid))) with check ((created_by = ( SELECT auth.uid() AS uid)));
create policy "JARVIS conversation messages read" on public."jarvis_messages" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM jarvis_conversations c
  WHERE ((c.id = jarvis_messages.conversation_id) AND (c.created_by = ( SELECT auth.uid() AS uid))))));
create policy "JARVIS conversation messages append" on public."jarvis_messages" as PERMISSIVE for INSERT to "authenticated" with check (((sender_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM jarvis_conversations c
  WHERE ((c.id = jarvis_messages.conversation_id) AND (c.created_by = ( SELECT auth.uid() AS uid)))))));
grant usage on schema public to authenticated;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant usage,select on all sequences in schema public to authenticated;
grant authenticated to current_user with inherit false;
create schema if not exists crm;
create table if not exists crm.website_sync_state(id boolean primary key default true check(id),cursor jsonb not null default '{}',lease uuid,lease_until timestamptz,last_success timestamptz,last_error text);
insert into crm.website_sync_state(id) values(true) on conflict do nothing;
alter sequence public.page_views_id_seq increment -1 minvalue -2147483648 maxvalue -1 start -1 restart -1;
