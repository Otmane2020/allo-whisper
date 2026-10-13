export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      auto_blog_posts: {
        Row: {
          article: Json
          created_at: string
          id: string
          primary_keyword: string
          publish_day: string
          slug: string
        }
        Insert: {
          article: Json
          created_at?: string
          id?: string
          primary_keyword: string
          publish_day: string
          slug: string
        }
        Update: {
          article?: Json
          created_at?: string
          id?: string
          primary_keyword?: string
          publish_day?: string
          slug?: string
        }
        Relationships: []
      }
      billing_plan_limits: {
        Row: {
          active: boolean
          created_at: string
          included_minutes: number
          included_seconds: number | null
          monthly_price_cents: number
          name: string
          plan_id: string
          updated_at: string
          yearly_price_cents: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          included_minutes: number
          included_seconds?: number | null
          monthly_price_cents: number
          name: string
          plan_id: string
          updated_at?: string
          yearly_price_cents: number
        }
        Update: {
          active?: boolean
          created_at?: string
          included_minutes?: number
          included_seconds?: number | null
          monthly_price_cents?: number
          name?: string
          plan_id?: string
          updated_at?: string
          yearly_price_cents?: number
        }
        Relationships: []
      }
      billing_usage_alerts: {
        Row: {
          business_id: string
          created_at: string
          id: number
          included_seconds: number
          period_start: string
          threshold_percent: number
          used_seconds: number
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: number
          included_seconds: number
          period_start: string
          threshold_percent: number
          used_seconds: number
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: number
          included_seconds?: number
          period_start?: string
          threshold_percent?: number
          used_seconds?: number
        }
        Relationships: []
      }
      billing_usage_monthly: {
        Row: {
          business_id: string
          call_count: number
          first_call_at: string | null
          included_seconds: number
          last_call_at: string | null
          period_end: string
          period_start: string
          plan_id: string
          updated_at: string
          used_seconds: number
        }
        Insert: {
          business_id: string
          call_count?: number
          first_call_at?: string | null
          included_seconds?: number
          last_call_at?: string | null
          period_end: string
          period_start: string
          plan_id?: string
          updated_at?: string
          used_seconds?: number
        }
        Update: {
          business_id?: string
          call_count?: number
          first_call_at?: string | null
          included_seconds?: number
          last_call_at?: string | null
          period_end?: string
          period_start?: string
          plan_id?: string
          updated_at?: string
          used_seconds?: number
        }
        Relationships: []
      }
      call_messages: {
        Row: {
          call_sid: string
          confidence: number | null
          content: string
          created_at: string
          id: string
          role: string
        }
        Insert: {
          call_sid: string
          confidence?: number | null
          content: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          call_sid?: string
          confidence?: number | null
          content?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_messages_call_sid_fkey"
            columns: ["call_sid"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["call_sid"]
          },
        ]
      }
      call_tool_events: {
        Row: {
          business_id: string
          call_sid: string
          created_at: string
          id: string
          result: Json
          tool: string
        }
        Insert: {
          business_id: string
          call_sid: string
          created_at?: string
          id?: string
          result: Json
          tool: string
        }
        Update: {
          business_id?: string
          call_sid?: string
          created_at?: string
          id?: string
          result?: Json
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_tool_events_call_sid_fkey"
            columns: ["call_sid"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["call_sid"]
          },
        ]
      }
      callback_requests: {
        Row: {
          business_id: string
          call_sid: string
          created_at: string
          id: string
          name: string
          phone: string
          reason: string
        }
        Insert: {
          business_id: string
          call_sid: string
          created_at?: string
          id?: string
          name: string
          phone: string
          reason: string
        }
        Update: {
          business_id?: string
          call_sid?: string
          created_at?: string
          id?: string
          name?: string
          phone?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "callback_requests_call_sid_fkey"
            columns: ["call_sid"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["call_sid"]
          },
        ]
      }
      calls: {
        Row: {
          business_id: string | null
          call_sid: string
          created_at: string
          direction: string
          duration_seconds: number | null
          ended_at: string | null
          from_number: string | null
          id: string
          started_at: string
          status: string
          summary: string | null
          to_number: string | null
        }
        Insert: {
          business_id?: string | null
          call_sid: string
          created_at?: string
          direction?: string
          duration_seconds?: number | null
          ended_at?: string | null
          from_number?: string | null
          id?: string
          started_at?: string
          status?: string
          summary?: string | null
          to_number?: string | null
        }
        Update: {
          business_id?: string | null
          call_sid?: string
          created_at?: string
          direction?: string
          duration_seconds?: number | null
          ended_at?: string | null
          from_number?: string | null
          id?: string
          started_at?: string
          status?: string
          summary?: string | null
          to_number?: string | null
        }
        Relationships: []
      }
      customer_voice_appointments: {
        Row: {
          business_id: string
          call_id: string
          created_at: string
          id: string
          name: string
          phone: string
          reason: string
          requested_at: string
          status: string
        }
        Insert: {
          business_id: string
          call_id: string
          created_at?: string
          id?: string
          name: string
          phone: string
          reason: string
          requested_at: string
          status?: string
        }
        Update: {
          business_id?: string
          call_id?: string
          created_at?: string
          id?: string
          name?: string
          phone?: string
          reason?: string
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      gateway_callback_jobs: {
        Row: {
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          line_phone: string
          status: string
          target_phone: string
        }
        Insert: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          line_phone: string
          status?: string
          target_phone: string
        }
        Update: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          line_phone?: string
          status?: string
          target_phone?: string
        }
        Relationships: []
      }
      gateway_status: {
        Row: {
          asterisk_ok: boolean
          business_id: string
          deepgram_ok: boolean
          diagnostics: Json
          last_call_at: string | null
          last_call_id: string | null
          ovh_registered: boolean
          updated_at: string
        }
        Insert: {
          asterisk_ok?: boolean
          business_id: string
          deepgram_ok?: boolean
          diagnostics?: Json
          last_call_at?: string | null
          last_call_id?: string | null
          ovh_registered?: boolean
          updated_at?: string
        }
        Update: {
          asterisk_ok?: boolean
          business_id?: string
          deepgram_ok?: boolean
          diagnostics?: Json
          last_call_at?: string | null
          last_call_id?: string | null
          ovh_registered?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      olivia_call_reports: {
        Row: {
          call_sid: string
          created_at: string
          model: string
          prospect_id: string
          summary: string
        }
        Insert: {
          call_sid: string
          created_at?: string
          model: string
          prospect_id: string
          summary: string
        }
        Update: {
          call_sid?: string
          created_at?: string
          model?: string
          prospect_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "olivia_call_reports_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      olivia_sales_context: {
        Row: {
          faq: string
          features: string
          id: number
          language_instructions: string
          objections: string
          product_summary: string
          updated_at: string
        }
        Insert: {
          faq?: string
          features?: string
          id?: number
          language_instructions?: string
          objections?: string
          product_summary?: string
          updated_at?: string
        }
        Update: {
          faq?: string
          features?: string
          id?: number
          language_instructions?: string
          objections?: string
          product_summary?: string
          updated_at?: string
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          billing_interval: string
          completed_at: string | null
          created_at: string
          selected_plan: string
          site_profile: Json | null
          site_url: string | null
          stage: string
          updated_at: string
          user_id: string
        }
        Insert: {
          billing_interval?: string
          completed_at?: string | null
          created_at?: string
          selected_plan?: string
          site_profile?: Json | null
          site_url?: string | null
          stage?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_interval?: string
          completed_at?: string | null
          created_at?: string
          selected_plan?: string
          site_profile?: Json | null
          site_url?: string | null
          stage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          agent_settings: Json
          company_name: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_superadmin: boolean
        }
        Insert: {
          agent_settings?: Json
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_superadmin?: boolean
        }
        Update: {
          agent_settings?: Json
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_superadmin?: boolean
        }
        Relationships: []
      }
      prospect_events: {
        Row: {
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          intent: string | null
          note: string | null
          prospect_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_type: string
          id?: string
          intent?: string | null
          note?: string | null
          prospect_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          intent?: string | null
          note?: string | null
          prospect_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_events_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_calls: {
        Row: {
          campaign_id: string | null
          created_at: string
          direction: string
          disposition: string | null
          duration_seconds: number
          ended_at: string | null
          id: string
          prospect_id: string | null
          recording_url: string | null
          started_at: string | null
          status: string
          summary: string | null
          transcript: string | null
          workspace_id: string
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string
          direction?: string
          disposition?: string | null
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          prospect_id?: string | null
          recording_url?: string | null
          started_at?: string | null
          status?: string
          summary?: string | null
          transcript?: string | null
          workspace_id: string
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          direction?: string
          disposition?: string | null
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          prospect_id?: string | null
          recording_url?: string | null
          started_at?: string | null
          status?: string
          summary?: string | null
          transcript?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_calls_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "prospection_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_calls_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospection_prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_calls_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_campaign_members: {
        Row: {
          attempts: number
          campaign_id: string
          created_at: string
          id: string
          last_attempt_at: string | null
          next_attempt_at: string | null
          prospect_id: string
          status: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          campaign_id: string
          created_at?: string
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string | null
          prospect_id: string
          status?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          campaign_id?: string
          created_at?: string
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string | null
          prospect_id?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_campaign_members_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "prospection_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_campaign_members_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospection_prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_campaign_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_campaigns: {
        Row: {
          audience_filter: Json
          calling_hours: Json
          completed_at: string | null
          created_at: string
          daily_limit: number
          id: string
          name: string
          objective: string | null
          retry_delay_minutes: number
          retry_limit: number
          script: string | null
          started_at: string | null
          status: string
          timezone: string
          updated_at: string
          voicemail_action: string
          workspace_id: string
        }
        Insert: {
          audience_filter?: Json
          calling_hours?: Json
          completed_at?: string | null
          created_at?: string
          daily_limit?: number
          id?: string
          name: string
          objective?: string | null
          retry_delay_minutes?: number
          retry_limit?: number
          script?: string | null
          started_at?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          voicemail_action?: string
          workspace_id: string
        }
        Update: {
          audience_filter?: Json
          calling_hours?: Json
          completed_at?: string | null
          created_at?: string
          daily_limit?: number
          id?: string
          name?: string
          objective?: string | null
          retry_delay_minutes?: number
          retry_limit?: number
          script?: string | null
          started_at?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          voicemail_action?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_events: {
        Row: {
          call_id: string | null
          campaign_id: string | null
          created_at: string
          detail: string | null
          event_type: string
          id: string
          metadata: Json
          prospect_id: string | null
          title: string
          workspace_id: string
        }
        Insert: {
          call_id?: string | null
          campaign_id?: string | null
          created_at?: string
          detail?: string | null
          event_type: string
          id?: string
          metadata?: Json
          prospect_id?: string | null
          title: string
          workspace_id: string
        }
        Update: {
          call_id?: string | null
          campaign_id?: string | null
          created_at?: string
          detail?: string | null
          event_type?: string
          id?: string
          metadata?: Json
          prospect_id?: string | null
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_events_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "prospection_calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "prospection_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_events_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospection_prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_import_jobs: {
        Row: {
          created_at: string
          duplicate_mode: string
          duplicate_rows: number
          file_name: string
          id: string
          imported_rows: number
          invalid_rows: number
          status: string
          total_rows: number
          updated_rows: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          duplicate_mode?: string
          duplicate_rows?: number
          file_name: string
          id?: string
          imported_rows?: number
          invalid_rows?: number
          status?: string
          total_rows?: number
          updated_rows?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          duplicate_mode?: string
          duplicate_rows?: number
          file_name?: string
          id?: string
          imported_rows?: number
          invalid_rows?: number
          status?: string
          total_rows?: number
          updated_rows?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_import_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_numbers: {
        Row: {
          created_at: string
          id: string
          mode: string
          ovh_forward_number: string | null
          public_number: string | null
          requested_prefix: string | null
          sip_login: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mode?: string
          ovh_forward_number?: string | null
          public_number?: string | null
          requested_prefix?: string | null
          sip_login?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          ovh_forward_number?: string | null
          public_number?: string | null
          requested_prefix?: string | null
          sip_login?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_numbers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_prospects: {
        Row: {
          activity: string | null
          archived_at: string | null
          company_name: string
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          last_call_at: string | null
          next_action_at: string | null
          notes: string | null
          opted_out_at: string | null
          owner_label: string | null
          phone: string | null
          priority: string
          score: number
          source: string
          status: string
          tags: string[]
          updated_at: string
          website: string | null
          workspace_id: string
        }
        Insert: {
          activity?: string | null
          archived_at?: string | null
          company_name: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          last_call_at?: string | null
          next_action_at?: string | null
          notes?: string | null
          opted_out_at?: string | null
          owner_label?: string | null
          phone?: string | null
          priority?: string
          score?: number
          source?: string
          status?: string
          tags?: string[]
          updated_at?: string
          website?: string | null
          workspace_id: string
        }
        Update: {
          activity?: string | null
          archived_at?: string | null
          company_name?: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          last_call_at?: string | null
          next_action_at?: string | null
          notes?: string | null
          opted_out_at?: string | null
          owner_label?: string | null
          phone?: string | null
          priority?: string
          score?: number
          source?: string
          status?: string
          tags?: string[]
          updated_at?: string
          website?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_prospects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          included_minutes: number
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          used_minutes: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          included_minutes?: number
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          used_minutes?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          included_minutes?: number
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          used_minutes?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_tasks: {
        Row: {
          call_id: string | null
          completed_at: string | null
          created_at: string
          due_at: string
          id: string
          note: string | null
          prospect_id: string | null
          status: string
          title: string
          type: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          call_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_at: string
          id?: string
          note?: string | null
          prospect_id?: string | null
          status?: string
          title: string
          type?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          call_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_at?: string
          id?: string
          note?: string | null
          prospect_id?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospection_tasks_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "prospection_calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_tasks_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospection_prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospection_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "prospection_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      prospection_workspaces: {
        Row: {
          agent_name: string
          agent_prompt: string | null
          company_name: string
          created_at: string
          id: string
          industry: string | null
          owner_id: string
          status: string
          updated_at: string
          website: string | null
        }
        Insert: {
          agent_name?: string
          agent_prompt?: string | null
          company_name?: string
          created_at?: string
          id?: string
          industry?: string | null
          owner_id: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          agent_name?: string
          agent_prompt?: string | null
          company_name?: string
          created_at?: string
          id?: string
          industry?: string | null
          owner_id?: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      public_demo_calls: {
        Row: {
          email: string | null
          id: string
          ip: string
          message: string
          phone: string
          requested_at: string
          status: string
        }
        Insert: {
          email?: string | null
          id?: string
          ip: string
          message: string
          phone: string
          requested_at?: string
          status: string
        }
        Update: {
          email?: string | null
          id?: string
          ip?: string
          message?: string
          phone?: string
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      public_demo_meetings: {
        Row: {
          activity: string
          call_id: string | null
          created_at: string
          email: string
          id: string
          name: string
          need: string | null
          note: string | null
          phone: string
          preferred_date: string
          prospect_id: string | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          activity: string
          call_id?: string | null
          created_at?: string
          email: string
          id?: string
          name: string
          need?: string | null
          note?: string | null
          phone: string
          preferred_date: string
          prospect_id?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          activity?: string
          call_id?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          need?: string | null
          note?: string | null
          phone?: string
          preferred_date?: string
          prospect_id?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_demo_meetings_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_prospects: {
        Row: {
          activity: string | null
          ai_test_done: boolean
          argument_1: string | null
          argument_2: string | null
          call_count: number
          call_result: string | null
          city: string | null
          company_name: string
          contact_name: string | null
          context: string | null
          created_at: string
          demo_call_consent: boolean
          do_not_contact: boolean
          e_shop: boolean
          email: string | null
          email_body: string | null
          email_subject: string | null
          followup_sms: string | null
          followup_step: number
          funnel_stage: string
          id: string
          intent: string | null
          last_action: string | null
          last_call_at: string | null
          likely_objection: string | null
          maps_url: string | null
          next_follow_up_at: string | null
          next_followup_date: string | null
          notes: string | null
          objection_received: string | null
          objection_response: string | null
          phone: string | null
          phone_pitch: string | null
          platform: string
          priority: string
          source: string
          status: string
          updated_at: string
          website: string | null
          zone: string | null
        }
        Insert: {
          activity?: string | null
          ai_test_done?: boolean
          argument_1?: string | null
          argument_2?: string | null
          call_count?: number
          call_result?: string | null
          city?: string | null
          company_name: string
          contact_name?: string | null
          context?: string | null
          created_at?: string
          demo_call_consent?: boolean
          do_not_contact?: boolean
          e_shop?: boolean
          email?: string | null
          email_body?: string | null
          email_subject?: string | null
          followup_sms?: string | null
          followup_step?: number
          funnel_stage?: string
          id?: string
          intent?: string | null
          last_action?: string | null
          last_call_at?: string | null
          likely_objection?: string | null
          maps_url?: string | null
          next_follow_up_at?: string | null
          next_followup_date?: string | null
          notes?: string | null
          objection_received?: string | null
          objection_response?: string | null
          phone?: string | null
          phone_pitch?: string | null
          platform?: string
          priority?: string
          source?: string
          status?: string
          updated_at?: string
          website?: string | null
          zone?: string | null
        }
        Update: {
          activity?: string | null
          ai_test_done?: boolean
          argument_1?: string | null
          argument_2?: string | null
          call_count?: number
          call_result?: string | null
          city?: string | null
          company_name?: string
          contact_name?: string | null
          context?: string | null
          created_at?: string
          demo_call_consent?: boolean
          do_not_contact?: boolean
          e_shop?: boolean
          email?: string | null
          email_body?: string | null
          email_subject?: string | null
          followup_sms?: string | null
          followup_step?: number
          funnel_stage?: string
          id?: string
          intent?: string | null
          last_action?: string | null
          last_call_at?: string | null
          likely_objection?: string | null
          maps_url?: string | null
          next_follow_up_at?: string | null
          next_followup_date?: string | null
          notes?: string | null
          objection_received?: string | null
          objection_response?: string | null
          phone?: string | null
          phone_pitch?: string | null
          platform?: string
          priority?: string
          source?: string
          status?: string
          updated_at?: string
          website?: string | null
          zone?: string | null
        }
        Relationships: []
      }
      store_sync_states: {
        Row: {
          counts: Json
          cursor_value: string | null
          last_error: string | null
          last_synced_at: string | null
          lease_id: string | null
          lease_until: string | null
          next_run_at: string
          phase: string
          run_id: string
          status: string
          store_id: string
          user_id: string
        }
        Insert: {
          counts?: Json
          cursor_value?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          next_run_at?: string
          phase?: string
          run_id?: string
          status?: string
          store_id: string
          user_id: string
        }
        Update: {
          counts?: Json
          cursor_value?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          next_run_at?: string
          phase?: string
          run_id?: string
          status?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_sync_states_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          access_orders: boolean
          access_pages: boolean
          access_products: boolean
          access_write: boolean
          api_key: string | null
          api_secret: string | null
          api_version: string
          created_at: string
          domain: string
          id: string
          last_checked_at: string | null
          last_error: string | null
          name: string
          platform: Database["public"]["Enums"]["store_platform"]
          status: string
          user_id: string
        }
        Insert: {
          access_orders?: boolean
          access_pages?: boolean
          access_products?: boolean
          access_write?: boolean
          api_key?: string | null
          api_secret?: string | null
          api_version?: string
          created_at?: string
          domain: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          name: string
          platform: Database["public"]["Enums"]["store_platform"]
          status?: string
          user_id: string
        }
        Update: {
          access_orders?: boolean
          access_pages?: boolean
          access_products?: boolean
          access_write?: boolean
          api_key?: string | null
          api_secret?: string | null
          api_version?: string
          created_at?: string
          domain?: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          name?: string
          platform?: Database["public"]["Enums"]["store_platform"]
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          received_at: string
          type: string
        }
        Insert: {
          event_id: string
          received_at?: string
          type: string
        }
        Update: {
          event_id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_interval: string | null
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          plan: string | null
          status: string
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          plan?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          plan?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          body: string
          created_at: string
          direction: string
          id: string
          provider_message_id: string | null
          recipient_email: string
          sender_email: string
          ticket_id: string
        }
        Insert: {
          body: string
          created_at?: string
          direction: string
          id?: string
          provider_message_id?: string | null
          recipient_email: string
          sender_email: string
          ticket_id: string
        }
        Update: {
          body?: string
          created_at?: string
          direction?: string
          id?: string
          provider_message_id?: string | null
          recipient_email?: string
          sender_email?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          business_id: string | null
          created_at: string
          id: string
          priority: string
          requester_email: string
          requester_name: string | null
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          business_id?: string | null
          created_at?: string
          id?: string
          priority?: string
          requester_email: string
          requester_name?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          id?: string
          priority?: string
          requester_email?: string
          requester_name?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      telephony_configs: {
        Row: {
          after_hours_message: string
          ai_enabled: boolean
          answer_mode: string
          business_id: string
          connection_mode: string | null
          created_at: string
          existing_number: string | null
          fallback_number: string | null
          greeting_enabled: boolean
          greeting_message: string
          greeting_music_library_id: string
          greeting_music_type: string
          greeting_music_volume: number
          hold_enabled: boolean
          hold_message: string
          hold_message_repeat_seconds: number
          hold_mix_mode: string
          hold_music_library_id: string
          hold_music_loop: boolean
          hold_music_path: string | null
          hold_music_type: string
          hold_music_volume: number
          language: string
          line_request_submitted_at: string | null
          overflow_seconds: number
          ovh_number: string | null
          provisioning_status: string
          requested_number_mode: string | null
          requested_prefix: string | null
          response_delay_seconds: number
          speech_rate: number
          transfer_number: string | null
          updated_at: string
          voice_gender: string
          voicemail_enabled: boolean
          voicemail_max_seconds: number
          voicemail_message: string
        }
        Insert: {
          after_hours_message?: string
          ai_enabled?: boolean
          answer_mode?: string
          business_id: string
          connection_mode?: string | null
          created_at?: string
          existing_number?: string | null
          fallback_number?: string | null
          greeting_enabled?: boolean
          greeting_message?: string
          greeting_music_library_id?: string
          greeting_music_type?: string
          greeting_music_volume?: number
          hold_enabled?: boolean
          hold_message?: string
          hold_message_repeat_seconds?: number
          hold_mix_mode?: string
          hold_music_library_id?: string
          hold_music_loop?: boolean
          hold_music_path?: string | null
          hold_music_type?: string
          hold_music_volume?: number
          language?: string
          line_request_submitted_at?: string | null
          overflow_seconds?: number
          ovh_number?: string | null
          provisioning_status?: string
          requested_number_mode?: string | null
          requested_prefix?: string | null
          response_delay_seconds?: number
          speech_rate?: number
          transfer_number?: string | null
          updated_at?: string
          voice_gender?: string
          voicemail_enabled?: boolean
          voicemail_max_seconds?: number
          voicemail_message?: string
        }
        Update: {
          after_hours_message?: string
          ai_enabled?: boolean
          answer_mode?: string
          business_id?: string
          connection_mode?: string | null
          created_at?: string
          existing_number?: string | null
          fallback_number?: string | null
          greeting_enabled?: boolean
          greeting_message?: string
          greeting_music_library_id?: string
          greeting_music_type?: string
          greeting_music_volume?: number
          hold_enabled?: boolean
          hold_message?: string
          hold_message_repeat_seconds?: number
          hold_mix_mode?: string
          hold_music_library_id?: string
          hold_music_loop?: boolean
          hold_music_path?: string | null
          hold_music_type?: string
          hold_music_volume?: number
          language?: string
          line_request_submitted_at?: string | null
          overflow_seconds?: number
          ovh_number?: string | null
          provisioning_status?: string
          requested_number_mode?: string | null
          requested_prefix?: string | null
          response_delay_seconds?: number
          speech_rate?: number
          transfer_number?: string | null
          updated_at?: string
          voice_gender?: string
          voicemail_enabled?: boolean
          voicemail_max_seconds?: number
          voicemail_message?: string
        }
        Relationships: []
      }
      tts_fixes: {
        Row: {
          created_at: string
          find: string
          id: number
          replace: string
          source_sentence: string | null
          status: string
          voice: string
        }
        Insert: {
          created_at?: string
          find: string
          id?: never
          replace: string
          source_sentence?: string | null
          status?: string
          voice: string
        }
        Update: {
          created_at?: string
          find?: string
          id?: never
          replace?: string
          source_sentence?: string | null
          status?: string
          voice?: string
        }
        Relationships: []
      }
      tts_tests: {
        Row: {
          created_at: string
          fix_id: number | null
          heard: string | null
          id: number
          ok: boolean
          sentence: string
          tries: number
          voice: string
        }
        Insert: {
          created_at?: string
          fix_id?: number | null
          heard?: string | null
          id?: never
          ok: boolean
          sentence: string
          tries?: number
          voice: string
        }
        Update: {
          created_at?: string
          fix_id?: number | null
          heard?: string | null
          id?: never
          ok?: boolean
          sentence?: string
          tries?: number
          voice?: string
        }
        Relationships: [
          {
            foreignKeyName: "tts_tests_fix_id_fkey"
            columns: ["fix_id"]
            isOneToOne: false
            referencedRelation: "tts_fixes"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_learning_events: {
        Row: {
          business_id: string | null
          call_id: string
          call_purpose: string | null
          created_at: string
          event_type: string
          id: string
          payload: Json
          prospect_id: string | null
        }
        Insert: {
          business_id?: string | null
          call_id: string
          call_purpose?: string | null
          created_at?: string
          event_type: string
          id?: string
          payload?: Json
          prospect_id?: string | null
        }
        Update: {
          business_id?: string | null
          call_id?: string
          call_purpose?: string | null
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json
          prospect_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_learning_events_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_orders: {
        Row: {
          business_id: string
          delivery_estimate: string | null
          identity_hash: string
          reference: string
          source_store_id: string | null
          status: string
          sync_run_id: string | null
          updated_at: string
        }
        Insert: {
          business_id: string
          delivery_estimate?: string | null
          identity_hash: string
          reference: string
          source_store_id?: string | null
          status: string
          sync_run_id?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          delivery_estimate?: string | null
          identity_hash?: string
          reference?: string
          source_store_id?: string | null
          status?: string
          sync_run_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_orders_source_store_id_fkey"
            columns: ["source_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_pages: {
        Row: {
          body: string
          business_id: string
          id: string
          source_store_id: string
          sync_run_id: string
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          business_id: string
          id: string
          source_store_id: string
          sync_run_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          business_id?: string
          id?: string
          source_store_id?: string
          sync_run_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_pages_source_store_id_fkey"
            columns: ["source_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_products: {
        Row: {
          attributes: Json
          business_id: string
          category: string
          currency: string
          description: string
          id: string
          price: number | null
          source_store_id: string | null
          stock: number | null
          sync_run_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          attributes?: Json
          business_id: string
          category?: string
          currency?: string
          description?: string
          id: string
          price?: number | null
          source_store_id?: string | null
          stock?: number | null
          sync_run_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          attributes?: Json
          business_id?: string
          category?: string
          currency?: string
          description?: string
          id?: string
          price?: number | null
          source_store_id?: string | null
          stock?: number | null
          sync_run_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_products_source_store_id_fkey"
            columns: ["source_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      voicemail_messages: {
        Row: {
          business_id: string
          call_sid: string
          caller_number: string | null
          created_at: string
          duration_seconds: number
          id: string
          listened_at: string | null
          recording_path: string
          transcript: string | null
        }
        Insert: {
          business_id: string
          call_sid: string
          caller_number?: string | null
          created_at?: string
          duration_seconds?: number
          id?: string
          listened_at?: string | null
          recording_path: string
          transcript?: string | null
        }
        Update: {
          business_id?: string
          call_sid?: string
          caller_number?: string | null
          created_at?: string
          duration_seconds?: number
          id?: string
          listened_at?: string | null
          recording_path?: string
          transcript?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voicemail_messages_call_sid_fkey"
            columns: ["call_sid"]
            isOneToOne: true
            referencedRelation: "calls"
            referencedColumns: ["call_sid"]
          },
        ]
      }
    }
    Views: {
      billing_usage_current: {
        Row: {
          billed_minutes: number | null
          billing_interval: string | null
          business_id: string | null
          call_count: number | null
          first_call_at: string | null
          included_minutes: number | null
          last_call_at: string | null
          period_end: string | null
          period_start: string | null
          plan_id: string | null
          plan_name: string | null
          remaining_minutes: number | null
          subscription_status: string | null
          updated_at: string | null
          usage_percent: number | null
          usage_status: string | null
          used_minutes: number | null
        }
        Relationships: []
      }
      prospect_funnel_kpis: {
        Row: {
          clients: number | null
          demos: number | null
          essais: number | null
          joints: number | null
          liens_envoyes: number | null
          tests_faits: number | null
          total: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      apply_store_sync: {
        Args: {
          p_cursor: string
          p_lease: string
          p_more: boolean
          p_next: string
          p_rows: Json
          p_store: string
        }
        Returns: boolean
      }
      claim_gateway_callback: {
        Args: { p_line_phone: string }
        Returns: {
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          line_phone: string
          status: string
          target_phone: string
        }[]
        SetofOptions: {
          from: "*"
          to: "gateway_callback_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_store_sync: { Args: { p_store?: string }; Returns: Json }
      configure_store_sync: { Args: { p_secret: string }; Returns: boolean }
      consume_store_sync_token: { Args: { p_token: string }; Returns: boolean }
      list_my_stores_safe: {
        Args: never
        Returns: {
          access_orders: boolean
          access_pages: boolean
          access_products: boolean
          access_write: boolean
          api_version: string
          domain: string
          id: string
          last_checked_at: string
          last_error: string
          name: string
          platform: Database["public"]["Enums"]["store_platform"]
          status: string
        }[]
      }
      refresh_billing_usage_month: {
        Args: { p_business_id: string; p_period_start: string }
        Returns: undefined
      }
      voice_import_resources: {
        Args: { p_orders: Json; p_products: Json }
        Returns: Json
      }
      voice_tool: {
        Args: {
          p_args: Json
          p_business: string
          p_call: string
          p_name: string
        }
        Returns: Json
      }
      voice_tool_base: {
        Args: {
          p_args: Json
          p_business: string
          p_call: string
          p_name: string
        }
        Returns: Json
      }
    }
    Enums: {
      store_platform: "shopify" | "woocommerce" | "prestashop"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      store_platform: ["shopify", "woocommerce", "prestashop"],
    },
  },
} as const
