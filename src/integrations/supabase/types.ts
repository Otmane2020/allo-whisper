export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type StoreSyncState = {
  store_id: string;
  user_id: string;
  phase: string;
  cursor_value: string | null;
  run_id: string;
  status: string;
  counts: Json;
  last_synced_at: string | null;
  next_run_at: string;
  lease_id: string | null;
  lease_until: string | null;
  last_error: string | null;
};

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      store_sync_states: {
        Row: StoreSyncState;
        Insert: Partial<StoreSyncState> & Pick<StoreSyncState, "store_id" | "user_id">;
        Update: Partial<StoreSyncState>;
        Relationships: [];
      };
      call_messages: {
        Row: {
          call_sid: string;
          confidence: number | null;
          content: string;
          created_at: string;
          id: string;
          role: string;
        };
        Insert: {
          call_sid: string;
          confidence?: number | null;
          content: string;
          created_at?: string;
          id?: string;
          role: string;
        };
        Update: {
          call_sid?: string;
          confidence?: number | null;
          content?: string;
          created_at?: string;
          id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "call_messages_call_sid_fkey";
            columns: ["call_sid"];
            isOneToOne: false;
            referencedRelation: "calls";
            referencedColumns: ["call_sid"];
          },
        ];
      };
      calls: {
        Row: {
          business_id: string | null;
          call_sid: string;
          created_at: string;
          direction: string;
          duration_seconds: number | null;
          ended_at: string | null;
          from_number: string | null;
          id: string;
          started_at: string;
          status: string;
          summary: string | null;
          to_number: string | null;
        };
        Insert: {
          business_id?: string | null;
          call_sid: string;
          created_at?: string;
          direction?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          from_number?: string | null;
          id?: string;
          started_at?: string;
          status?: string;
          summary?: string | null;
          to_number?: string | null;
        };
        Update: {
          business_id?: string | null;
          call_sid?: string;
          created_at?: string;
          direction?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          from_number?: string | null;
          id?: string;
          started_at?: string;
          status?: string;
          summary?: string | null;
          to_number?: string | null;
        };
        Relationships: [];
      };
      gateway_status: {
        Row: {
          asterisk_ok: boolean;
          business_id: string;
          deepgram_ok: boolean;
          diagnostics: Json;
          last_call_at: string | null;
          last_call_id: string | null;
          ovh_registered: boolean;
          updated_at: string;
        };
        Insert: {
          asterisk_ok?: boolean;
          business_id: string;
          deepgram_ok?: boolean;
          diagnostics?: Json;
          last_call_at?: string | null;
          last_call_id?: string | null;
          ovh_registered?: boolean;
          updated_at?: string;
        };
        Update: {
          asterisk_ok?: boolean;
          business_id?: string;
          deepgram_ok?: boolean;
          diagnostics?: Json;
          last_call_at?: string | null;
          last_call_id?: string | null;
          ovh_registered?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          agent_settings: Json;
          company_name: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
        };
        Insert: {
          agent_settings?: Json;
          company_name?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
        };
        Update: {
          agent_settings?: Json;
          company_name?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          user_id: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string;
          plan: string;
          status: string;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id: string;
          plan: string;
          status: string;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Insert"]>;
        Relationships: [];
      };
      stripe_webhook_events: {
        Row: { id: string; event_type: string; processed_at: string };
        Insert: { id: string; event_type: string; processed_at?: string };
        Update: never;
        Relationships: [];
      };
      stores: {
        Row: {
          access_orders: boolean;
          access_pages: boolean;
          access_products: boolean;
          access_write: boolean;
          api_key: string | null;
          api_secret: string | null;
          api_version: string;
          created_at: string;
          domain: string;
          id: string;
          last_checked_at: string | null;
          last_error: string | null;
          name: string;
          platform: Database["public"]["Enums"]["store_platform"];
          status: string;
          user_id: string;
        };
        Insert: {
          access_orders?: boolean;
          access_pages?: boolean;
          access_products?: boolean;
          access_write?: boolean;
          api_key?: string | null;
          api_secret?: string | null;
          api_version?: string;
          created_at?: string;
          domain: string;
          id?: string;
          last_checked_at?: string | null;
          last_error?: string | null;
          name: string;
          platform: Database["public"]["Enums"]["store_platform"];
          status?: string;
          user_id: string;
        };
        Update: {
          access_orders?: boolean;
          access_pages?: boolean;
          access_products?: boolean;
          access_write?: boolean;
          api_key?: string | null;
          api_secret?: string | null;
          api_version?: string;
          created_at?: string;
          domain?: string;
          id?: string;
          last_checked_at?: string | null;
          last_error?: string | null;
          name?: string;
          platform?: Database["public"]["Enums"]["store_platform"];
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      telephony_configs: {
        Row: {
          after_hours_message: string;
          answer_mode: string;
          business_id: string;
          created_at: string;
          fallback_number: string | null;
          greeting_message: string;
          hold_message: string;
          hold_music_library_id: string;
          hold_music_loop: boolean;
          hold_music_path: string | null;
          hold_music_type: string;
          hold_music_volume: number;
          language: string;
          overflow_seconds: number;
          ovh_number: string | null;
          response_delay_seconds: number;
          speech_rate: number;
          transfer_number: string | null;
          updated_at: string;
          voice_gender: string;
          voicemail_message: string;
        };
        Insert: {
          after_hours_message?: string;
          answer_mode?: string;
          business_id: string;
          created_at?: string;
          fallback_number?: string | null;
          greeting_message?: string;
          hold_message?: string;
          hold_music_library_id?: string;
          hold_music_loop?: boolean;
          hold_music_path?: string | null;
          hold_music_type?: string;
          hold_music_volume?: number;
          language?: string;
          overflow_seconds?: number;
          ovh_number?: string | null;
          response_delay_seconds?: number;
          speech_rate?: number;
          transfer_number?: string | null;
          updated_at?: string;
          voice_gender?: string;
          voicemail_message?: string;
        };
        Update: {
          after_hours_message?: string;
          answer_mode?: string;
          business_id?: string;
          created_at?: string;
          fallback_number?: string | null;
          greeting_message?: string;
          hold_message?: string;
          hold_music_library_id?: string;
          hold_music_loop?: boolean;
          hold_music_path?: string | null;
          hold_music_type?: string;
          hold_music_volume?: number;
          language?: string;
          overflow_seconds?: number;
          ovh_number?: string | null;
          response_delay_seconds?: number;
          speech_rate?: number;
          transfer_number?: string | null;
          updated_at?: string;
          voice_gender?: string;
          voicemail_message?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      consume_store_sync_token: { Args: { p_token: string }; Returns: boolean };
      configure_store_sync: { Args: { p_secret: string | null }; Returns: boolean };
      claim_store_sync: { Args: { p_store: string | null }; Returns: Json };
      apply_store_sync: {
        Args: {
          p_store: string;
          p_lease: string;
          p_rows: Json;
          p_cursor: string | null;
          p_more: boolean;
          p_next: string | null;
        };
        Returns: boolean;
      };
      voice_import_resources: { Args: { p_products: Json; p_orders: Json }; Returns: Json };
      voice_tool: {
        Args: { p_business: string; p_call: string; p_name: string; p_args: Json };
        Returns: Json;
      };
    };
    Enums: {
      store_platform: "shopify" | "woocommerce" | "prestashop";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      store_platform: ["shopify", "woocommerce", "prestashop"],
    },
  },
} as const;
