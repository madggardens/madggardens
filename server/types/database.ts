export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      sync_achievements: {
        Args: { p_user_id: string; p_catalog: Json };
        Returns: Json;
      };
      visit_garden_for_achievements: {
        Args: { p_user_id: string; p_garden_id: string };
        Returns: boolean;
      };
      feature_achievement: {
        Args: { p_user_id: string; p_achievement_id: string | null };
        Returns: boolean;
      };
      read_achievement_notices: {
        Args: { p_user_id: string; p_ids: string[] };
        Returns: undefined;
      };
      get_featured_achievements: {
        Args: { p_user_ids: string[] };
        Returns: { user_id: string; achievement_id: string }[];
      };
      get_community_achievement_profile: {
        Args: { p_user_id: string };
        Returns: Json;
      };
      create_app_suggestion: {
        Args: {
          p_submitted_by: string;
          p_category: 'feature' | 'usability' | 'accessibility' | 'other';
          p_title: string;
          p_body: string;
        };
        Returns: string;
      };
      list_app_suggestions: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          submitted_by: string | null;
          author_nickname: string | null;
          author_email: string | null;
          category: 'feature' | 'usability' | 'accessibility' | 'other';
          title: string;
          body: string;
          created_at: string;
        }[];
      };
      list_public_gardens: {
        Args: {
          p_min_longitude: number;
          p_min_latitude: number;
          p_max_longitude: number;
          p_max_latitude: number;
          p_status?: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          p_limit?: number;
          p_cursor_created_at?: string;
          p_cursor_id?: string;
        };
        Returns: {
          id: string;
          name: string;
          longitude: number;
          latitude: number;
          status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          thumbnail_path: string | null;
          created_at: string;
        }[];
      };
      get_visible_garden_by_reference: {
        Args: {
          p_id?: string;
          p_slug?: string;
          p_viewer_id?: string;
          p_is_admin?: boolean;
        };
        Returns: Json;
      };
      reserve_garden_photo: {
        Args: {
          p_id: string;
          p_owner_id: string;
          p_original_path: string;
          p_mime_type: string;
          p_size_bytes: number;
          p_upload_expires_at: string;
        };
        Returns: string;
      };
      set_reserved_photo_taken_on: {
        Args: { p_id: string; p_owner_id: string; p_taken_on: string };
        Returns: boolean;
      };
      create_garden_idempotent: {
        Args: {
          p_created_by: string;
          p_idempotency_key: string;
          p_request_hash: string;
          p_name: string;
          p_description: string;
          p_longitude: number;
          p_latitude: number;
          p_status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          p_photo_ids: string[];
        };
        Returns: Json;
      };
      replace_garden_plants: {
        Args: { p_garden_id: string; p_plants: Json };
        Returns: boolean;
      };
      replace_garden_needs: {
        Args: { p_garden_id: string; p_needs: string[] };
        Returns: boolean;
      };
      get_garden_needs: {
        Args: { p_garden_id: string };
        Returns: { need: string }[];
      };
      add_garden_suggestion_plants: {
        Args: { p_suggestion_id: string; p_plants: Json };
        Returns: boolean;
      };
      create_garden_plant_suggestion: {
        Args: { p_garden_id: string; p_submitted_by: string; p_plants: Json };
        Returns: string;
      };
      get_garden_plants: {
        Args: { p_garden_id: string };
        Returns: {
          taxon_id: number;
          scientific_name: string;
          common_name: string | null;
          rank: string;
          family: string | null;
          photo_url: string | null;
          photo_attribution: string | null;
          photo_license_code: string | null;
        }[];
      };
      get_suggestion_plants: {
        Args: { p_suggestion_id: string };
        Returns: {
          taxon_id: number;
          scientific_name: string;
          common_name: string | null;
          rank: string;
          family: string | null;
          photo_url: string | null;
          photo_attribution: string | null;
          photo_license_code: string | null;
        }[];
      };
      get_unassociated_photos: {
        Args: {
          p_owner_id: string;
          p_photo_ids: string[];
        };
        Returns: Json;
      };
      get_idempotent_creation: {
        Args: {
          p_created_by: string;
          p_idempotency_key: string;
          p_request_hash: string;
        };
        Returns: Json;
      };
      list_owner_gardens: {
        Args: {
          p_owner_id: string;
          p_moderation?: 'pendiente' | 'aprobado' | 'rechazado';
          p_limit?: number;
          p_cursor_created_at?: string;
          p_cursor_id?: string;
        };
        Returns: {
          id: string;
          name: string;
          status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          moderation: 'pendiente' | 'aprobado' | 'rechazado';
          rejection_reason: string | null;
          longitude: number;
          latitude: number;
          created_at: string;
          updated_at: string;
        }[];
      };
      update_owner_garden: {
        Args: {
          p_owner_id: string;
          p_id: string;
          p_name?: string;
          p_description?: string | null;
          p_description_present?: boolean;
          p_longitude?: number;
          p_latitude?: number;
          p_status?: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
        };
        Returns: boolean;
      };
      update_owner_garden_v4: {
        Args: {
          p_owner_id: string;
          p_id: string;
          p_name?: string;
          p_description?: string | null;
          p_description_present?: boolean;
          p_longitude?: number;
          p_latitude?: number;
          p_status?: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          p_photo_ids?: string[];
          p_needs?: string[];
          p_plants?: Json;
        };
        Returns: Json;
      };
      soft_delete_owner_garden: {
        Args: { p_owner_id: string; p_id: string };
        Returns: boolean;
      };
      list_admin_gardens: {
        Args: {
          p_moderation?: 'pendiente' | 'aprobado' | 'rechazado';
          p_limit?: number;
          p_cursor_created_at?: string;
          p_cursor_id?: string;
        };
        Returns: {
          id: string;
          name: string;
          status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
          moderation: 'pendiente' | 'aprobado' | 'rechazado';
          rejection_reason: string | null;
          longitude: number;
          latitude: number;
          created_at: string;
          updated_at: string;
        }[];
      };
      create_garden_suggestion: {
        Args: {
          p_garden_id: string;
          p_submitted_by: string;
          p_description: string | null;
          p_description_present: boolean;
          p_photo_ids: string[];
        };
        Returns: string;
      };
      create_garden_suggestion_v2: {
        Args: {
          p_garden_id: string;
          p_submitted_by: string;
          p_name: string | null;
          p_name_present: boolean;
          p_description: string | null;
          p_description_present: boolean;
          p_longitude: number | null;
          p_latitude: number | null;
          p_location_present: boolean;
          p_status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante' | null;
          p_status_present: boolean;
          p_needs: string[];
          p_needs_present: boolean;
          p_plants_present: boolean;
          p_photo_ids: string[];
        };
        Returns: string;
      };
      list_user_suggestions: {
        Args: { p_user_id: string; p_limit?: number };
        Returns: {
          id: string;
          garden_id: string;
          garden_name: string;
          status: 'pendiente' | 'procesando' | 'aprobada' | 'rechazada';
          rejection_reason: string | null;
          photo_count: number;
          created_at: string;
          updated_at: string;
        }[];
      };
      list_reviewable_suggestions: {
        Args: { p_user_id: string; p_is_admin: boolean; p_limit?: number };
        Returns: {
          id: string;
          garden_id: string;
          garden_name: string;
          status: 'pendiente' | 'procesando' | 'aprobada' | 'rechazada';
          submitted_by: string | null;
          photo_count: number;
          created_at: string;
          updated_at: string;
        }[];
      };
      get_garden_suggestion: {
        Args: { p_id: string; p_viewer_id: string; p_is_admin?: boolean };
        Returns: Json;
      };
      cancel_garden_suggestion: {
        Args: { p_id: string; p_actor_id: string };
        Returns: Json;
      };
      begin_suggestion_approval: {
        Args: { p_id: string; p_actor_id: string; p_is_admin: boolean };
        Returns: Json;
      };
      complete_suggestion_approval: {
        Args: {
          p_id: string;
          p_actor_id: string;
          p_request_id: string;
          p_photo_ids: string[];
          p_public_paths: string[];
          p_thumbnail_paths: string[];
        };
        Returns: boolean;
      };
      fail_suggestion_approval: { Args: { p_id: string }; Returns: undefined };
      reject_garden_suggestion: {
        Args: {
          p_id: string;
          p_actor_id: string;
          p_is_admin: boolean;
          p_request_id: string;
          p_reason: string;
        };
        Returns: Json;
      };
      update_admin_garden: {
        Args: {
          p_actor_id: string;
          p_request_id: string;
          p_id: string;
          p_name?: string;
          p_description?: string | null;
          p_description_present?: boolean;
          p_longitude?: number;
          p_latitude?: number;
          p_status?: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
        };
        Returns: boolean;
      };
      soft_delete_admin_garden: {
        Args: { p_actor_id: string; p_request_id: string; p_id: string };
        Returns: boolean;
      };
      begin_garden_approval: { Args: { p_id: string }; Returns: Json };
      complete_garden_approval: {
        Args: {
          p_id: string;
          p_actor_id: string;
          p_request_id: string;
          p_photo_ids: string[];
          p_public_paths: string[];
          p_thumbnail_paths: string[];
        };
        Returns: boolean;
      };
      fail_garden_approval: { Args: { p_id: string }; Returns: undefined };
      reject_garden: {
        Args: { p_id: string; p_actor_id: string; p_request_id: string; p_reason: string };
        Returns: boolean;
      };
      claim_expired_cleanup: { Args: Record<never, never>; Returns: Json };
      preview_expired_cleanup: { Args: Record<never, never>; Returns: Json };
      finalize_expired_cleanup: {
        Args: { p_orphan_paths: string[]; p_retained_paths: string[] };
        Returns: number;
      };
      prepare_account_deletion: { Args: { p_user_id: string }; Returns: Json };
      finalize_account_deletion: { Args: { p_user_id: string }; Returns: Json };
      get_user_nickname: { Args: { p_user_id: string }; Returns: string | null };
      set_user_nickname: { Args: { p_user_id: string; p_nickname: string }; Returns: string };
      list_garden_comments: {
        Args: { p_garden_id: string; p_viewer_id: string; p_is_admin?: boolean };
        Returns: {
          id: string;
          garden_id: string;
          parent_comment_id: string | null;
          author_id: string | null;
          nickname: string;
          body: string;
          created_at: string;
          is_own: boolean;
          reported_by_viewer: boolean;
        }[];
      };
      create_garden_comment: {
        Args: {
          p_garden_id: string;
          p_author_id: string;
          p_body: string;
          p_parent_comment_id?: string | null;
        };
        Returns: string;
      };
      report_garden_comment: {
        Args: { p_comment_id: string; p_reported_by: string };
        Returns: boolean;
      };
      list_reported_garden_comments: {
        Args: Record<never, never>;
        Returns: {
          comment_id: string;
          garden_id: string;
          garden_name: string;
          author_nickname: string;
          body: string;
          comment_created_at: string;
          report_count: number;
          first_reported_at: string;
        }[];
      };
      moderate_garden_comment_reports: {
        Args: { p_comment_id: string; p_moderator_id: string; p_action: string };
        Returns: boolean;
      };
    };
    Enums: {
      garden_status: 'vacio' | 'en_proceso' | 'plantado' | 'exuberante';
      moderation_status: 'pendiente' | 'aprobado' | 'rechazado';
      photo_status: 'subida' | 'procesando' | 'publicada' | 'fallida';
      suggestion_status: 'pendiente' | 'procesando' | 'aprobada' | 'rechazada';
    };
    CompositeTypes: Record<never, never>;
  };
};
