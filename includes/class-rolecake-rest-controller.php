<?php
/**
 * Rolecake REST API Controller.
 *
 * Exposes safe, capability-checked endpoints under rolecake/v1 for reading
 * and mutating WordPress roles, capabilities, per-user overrides, and audit logs.
 *
 * @package PxlmRolecake
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST controller for managing WordPress roles, capabilities, users, and audit logs.
 */
class Rolecake_REST_Controller extends WP_REST_Controller {

	/**
	 * REST API namespace.
	 *
	 * @var string
	 */
	protected $namespace = 'rolecake/v1';

	/**
	 * Core WordPress role slugs that cannot be deleted.
	 *
	 * @var array<int, string>
	 */
	private const CORE_ROLES = array(
		'administrator',
		'editor',
		'author',
		'contributor',
		'subscriber',
	);

	/**
	 * Registers all Rolecake REST API routes.
	 */
	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/roles',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( $this, 'get_roles' ),
					'permission_callback' => array( $this, 'check_admin_permission' ),
				),
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'create_role' ),
					'permission_callback' => array( $this, 'check_admin_permission' ),
				),
			)
		);

		register_rest_route(
			$this->namespace,
			'/roles/(?P<slug>[a-z0-9_]+)',
			array(
				array(
					'methods'             => WP_REST_Server::EDITABLE,
					'callback'            => array( $this, 'update_role' ),
					'permission_callback' => array( $this, 'check_admin_permission' ),
				),
				array(
					'methods'             => WP_REST_Server::DELETABLE,
					'callback'            => array( $this, 'delete_role' ),
					'permission_callback' => array( $this, 'check_admin_permission' ),
				),
			)
		);

		register_rest_route(
			$this->namespace,
			'/users',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_users' ),
				'permission_callback' => array( $this, 'check_admin_permission' ),
			)
		);

		register_rest_route(
			$this->namespace,
			'/users/(?P<id>[0-9]+)',
			array(
				'methods'             => WP_REST_Server::EDITABLE,
				'callback'            => array( $this, 'update_user' ),
				'permission_callback' => array( $this, 'check_admin_permission' ),
			)
		);

		register_rest_route(
			$this->namespace,
			'/audit-log',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_audit_log' ),
				'permission_callback' => array( $this, 'check_admin_permission' ),
			)
		);
	}

	/**
	 * Checks whether the current user can manage roles and capabilities.
	 *
	 * @return bool True if the current user has administrative permissions.
	 */
	public function check_admin_permission(): bool {
		return current_user_can( 'manage_options' ) && current_user_can( 'promote_users' );
	}

	/**
	 * Returns all registered WordPress roles and their granted capabilities.
	 *
	 * @return WP_REST_Response Roles list response.
	 */
	public function get_roles(): WP_REST_Response {
		$wp_roles  = wp_roles();
		$role_meta = get_option( 'rolecake_role_meta', array() );
		if ( ! is_array( $role_meta ) ) {
			$role_meta = array();
		}

		$items = array();
		foreach ( $wp_roles->roles as $slug => $details ) {
			$caps    = array_keys( array_filter( $details['capabilities'] ?? array() ) );
			$items[] = array(
				'slug'        => $slug,
				'name'        => translate_user_role( $details['name'] ),
				'desc'        => isset( $role_meta[ $slug ]['desc'] ) && is_string( $role_meta[ $slug ]['desc'] )
					? $role_meta[ $slug ]['desc']
					: '',
				'isCore'      => in_array( $slug, self::CORE_ROLES, true ),
				'isProtected' => 'administrator' === $slug,
				'caps'        => array_values( $caps ),
			);
		}

		return rest_ensure_response( $items );
	}

	/**
	 * Creates a new custom WordPress role.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Created role response or error.
	 */
	public function create_role( WP_REST_Request $request ) {
		$slug = sanitize_key( (string) $request->get_param( 'slug' ) );
		$name = sanitize_text_field( (string) $request->get_param( 'name' ) );
		$desc = sanitize_textarea_field( (string) $request->get_param( 'desc' ) );
		$note = sanitize_text_field( (string) $request->get_param( 'note' ) );
		$caps = array_values( array_unique( array_filter( array_map( 'sanitize_key', (array) $request->get_param( 'caps' ) ) ) ) );

		if ( '' === $slug || '' === $name || ! preg_match( '/^[a-z][a-z0-9_]*$/', $slug ) ) {
			return new WP_Error(
				'rolecake_invalid_role',
				__( 'ロール名とスラッグ（英小文字・数字・アンダースコア）は必須です。', 'pxlm-rolecake' ),
				array( 'status' => 400 )
			);
		}

		if ( get_role( $slug ) ) {
			return new WP_Error(
				'rolecake_duplicate_role',
				__( '指定されたスラッグはすでに存在します。', 'pxlm-rolecake' ),
				array( 'status' => 409 )
			);
		}

		$cap_map = array_fill_keys( $caps, true );
		add_role( $slug, $name, $cap_map );

		if ( '' !== $desc ) {
			$this->save_role_description( $slug, $desc );
		}

		$this->append_audit_log(
			__( 'カスタムロールを作成', 'pxlm-rolecake' ),
			sprintf( '%s (%s)', $name, $slug ),
			array(
				'added'   => $caps,
				'removed' => array(),
			),
			$note,
			$slug
		);

		return rest_ensure_response(
			array(
				'slug'        => $slug,
				'name'        => $name,
				'desc'        => $desc,
				'isCore'      => false,
				'isProtected' => false,
				'caps'        => $caps,
			)
		);
	}

	/**
	 * Updates granted capabilities and optional metadata for an existing role.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Updated role summary or error.
	 */
	public function update_role( WP_REST_Request $request ) {
		$slug = sanitize_key( (string) $request['slug'] );
		if ( 'administrator' === $slug ) {
			return new WP_Error(
				'rolecake_protected_role',
				__( '管理者ロールは保護されています。', 'pxlm-rolecake' ),
				array( 'status' => 403 )
			);
		}

		$role = get_role( $slug );
		if ( ! $role ) {
			return new WP_Error(
				'rolecake_not_found',
				__( 'ロールが見つかりません。', 'pxlm-rolecake' ),
				array( 'status' => 404 )
			);
		}

		$wp_roles = wp_roles();
		$name     = $request->get_param( 'name' );
		if ( is_string( $name ) && '' !== trim( $name ) ) {
			$clean_name                       = sanitize_text_field( $name );
			$wp_roles->roles[ $slug ]['name'] = $clean_name;
			$wp_roles->role_names[ $slug ]    = $clean_name;
			update_option( $wp_roles->role_key, $wp_roles->roles );
		}

		$desc = $request->get_param( 'desc' );
		if ( is_string( $desc ) ) {
			$this->save_role_description( $slug, sanitize_textarea_field( $desc ) );
		}

		$added   = array();
		$removed = array();

		$raw_caps = $request->get_param( 'caps' );
		if ( is_array( $raw_caps ) ) {
			$next_caps = array_values( array_unique( array_filter( array_map( 'sanitize_key', $raw_caps ) ) ) );
			$prev_caps = array_values( array_keys( array_filter( $role->capabilities ) ) );

			$added   = array_values( array_diff( $next_caps, $prev_caps ) );
			$removed = array_values( array_diff( $prev_caps, $next_caps ) );

			foreach ( $added as $cap ) {
				$role->add_cap( $cap, true );
			}
			foreach ( $removed as $cap ) {
				$role->remove_cap( $cap );
			}

			$note         = sanitize_text_field( (string) $request->get_param( 'note' ) );
			$display_name = translate_user_role( $wp_roles->roles[ $slug ]['name'] ?? $slug );

			$this->append_audit_log(
				__( 'ロール権限を更新', 'pxlm-rolecake' ),
				sprintf( '%s (%s)', $display_name, $slug ),
				array(
					'added'   => $added,
					'removed' => $removed,
				),
				$note,
				$slug,
				$prev_caps
			);
		}

		return rest_ensure_response(
			array(
				'slug'    => $slug,
				'added'   => $added,
				'removed' => $removed,
			)
		);
	}

	/**
	 * Deletes a custom WordPress role and reassigns affected users to subscriber.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Deletion response or error.
	 */
	public function delete_role( WP_REST_Request $request ) {
		$slug = sanitize_key( (string) $request['slug'] );
		if ( in_array( $slug, self::CORE_ROLES, true ) ) {
			return new WP_Error(
				'rolecake_core_role',
				__( 'WordPress 標準ロールは削除できません。', 'pxlm-rolecake' ),
				array( 'status' => 403 )
			);
		}

		$role = get_role( $slug );
		if ( ! $role ) {
			return new WP_Error(
				'rolecake_not_found',
				__( 'ロールが見つかりません。', 'pxlm-rolecake' ),
				array( 'status' => 404 )
			);
		}

		$wp_roles     = wp_roles();
		$display_name = translate_user_role( $wp_roles->roles[ $slug ]['name'] ?? $slug );
		$prev_caps    = array_values( array_keys( array_filter( $role->capabilities ) ) );

		$affected_users = get_users(
			array(
				'role'   => $slug,
				'fields' => 'all',
			)
		);

		foreach ( $affected_users as $user ) {
			if ( ! $user instanceof WP_User ) {
				continue;
			}
			$user->remove_role( $slug );
			if ( empty( $user->roles ) ) {
				$user->add_role( 'subscriber' );
			}
		}

		remove_role( $slug );

		$role_meta = get_option( 'rolecake_role_meta', array() );
		if ( is_array( $role_meta ) && isset( $role_meta[ $slug ] ) ) {
			unset( $role_meta[ $slug ] );
			update_option( 'rolecake_role_meta', $role_meta, false );
		}

		$this->append_audit_log(
			__( 'カスタムロールを削除', 'pxlm-rolecake' ),
			sprintf( '%s (%s)', $display_name, $slug ),
			array(
				'added'   => array(),
				'removed' => $prev_caps,
			),
			count( $affected_users ) > 0
				/* translators: %d: Number of reassigned users. */
				? sprintf( __( '所属ユーザー %d 名を購読者へ移行', 'pxlm-rolecake' ), count( $affected_users ) )
				: __( '所属ユーザーなし', 'pxlm-rolecake' ),
			$slug
		);

		return rest_ensure_response( array( 'deleted' => $slug ) );
	}

	/**
	 * Returns WordPress users with their primary role, extra roles, and individual capability overrides.
	 *
	 * @return WP_REST_Response Users list response.
	 */
	public function get_users(): WP_REST_Response {
		$wp_roles = wp_roles();
		$users    = get_users(
			array(
				'number'  => 200,
				'orderby' => 'ID',
				'order'   => 'ASC',
			)
		);

		$items = array();
		foreach ( $users as $user ) {
			if ( ! $user instanceof WP_User ) {
				continue;
			}
			$items[] = $this->format_user_record( $user, $wp_roles );
		}

		return rest_ensure_response( $items );
	}

	/**
	 * Updates a WordPress user's primary role, secondary roles, and per-user capability overrides.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Updated user record or error.
	 */
	public function update_user( WP_REST_Request $request ) {
		$user_id = absint( $request['id'] );
		$user    = get_userdata( $user_id );

		if ( ! $user instanceof WP_User ) {
			return new WP_Error(
				'rolecake_user_not_found',
				__( 'ユーザーが見つかりません。', 'pxlm-rolecake' ),
				array( 'status' => 404 )
			);
		}

		$wp_roles     = wp_roles();
		$primary_role = sanitize_key( (string) $request->get_param( 'primaryRole' ) );
		if ( '' === $primary_role || ! $wp_roles->is_role( $primary_role ) ) {
			return new WP_Error(
				'rolecake_invalid_role',
				__( '有効な主ロールを指定してください。', 'pxlm-rolecake' ),
				array( 'status' => 400 )
			);
		}

		$extra_roles = array_values(
			array_unique(
				array_filter(
					array_map( 'sanitize_key', (array) $request->get_param( 'extraRoles' ) ),
					static function ( string $slug ) use ( $wp_roles, $primary_role ): bool {
						return $slug !== $primary_role && $wp_roles->is_role( $slug );
					}
				)
			)
		);

		// Prevent current admin from accidentally locking themselves out of administrator role.
		if ( get_current_user_id() === $user->ID && in_array( 'administrator', $user->roles, true ) ) {
			$next_roles = array_merge( array( $primary_role ), $extra_roles );
			if ( ! in_array( 'administrator', $next_roles, true ) ) {
				return new WP_Error(
					'rolecake_self_demote_blocked',
					__( '現在ログイン中の管理者自身から administrator ロールを外すことはできません。', 'pxlm-rolecake' ),
					array( 'status' => 403 )
				);
			}
		}

		$grant_caps = array_values(
			array_unique(
				array_filter(
					array_map( 'sanitize_key', (array) $request->get_param( 'grantCaps' ) ),
					static function ( string $cap ) use ( $wp_roles ): bool {
						return '' !== $cap && ! $wp_roles->is_role( $cap );
					}
				)
			)
		);

		$deny_caps = array_values(
			array_unique(
				array_filter(
					array_map( 'sanitize_key', (array) $request->get_param( 'denyCaps' ) ),
					static function ( string $cap ) use ( $wp_roles, $grant_caps ): bool {
						return '' !== $cap && ! $wp_roles->is_role( $cap ) && ! in_array( $cap, $grant_caps, true );
					}
				)
			)
		);

		// Replace roles and individual capability overrides in wp_usermeta.
		$user->remove_all_caps();
		$user->set_role( $primary_role );
		foreach ( $extra_roles as $extra_role ) {
			$user->add_role( $extra_role );
		}
		foreach ( $grant_caps as $cap ) {
			$user->add_cap( $cap, true );
		}
		foreach ( $deny_caps as $cap ) {
			$user->add_cap( $cap, false );
		}

		$this->append_audit_log(
			__( 'ユーザー個別権限を更新', 'pxlm-rolecake' ),
			sprintf( '%s (%s)', $user->display_name, $user->user_login ),
			array(
				'added'   => $grant_caps,
				'removed' => $deny_caps,
			),
			sprintf(
				'主ロール: %s%s',
				$primary_role,
				! empty( $extra_roles ) ? ' / 追加: ' . implode( ', ', $extra_roles ) : ''
			)
		);

		$refreshed = get_userdata( $user->ID );
		return rest_ensure_response(
			$this->format_user_record( $refreshed instanceof WP_User ? $refreshed : $user, $wp_roles )
		);
	}

	/**
	 * Retrieves stored Rolecake audit log entries.
	 *
	 * @return WP_REST_Response Audit log entries response.
	 */
	public function get_audit_log(): WP_REST_Response {
		$log = get_option( 'rolecake_audit_log', array() );
		return rest_ensure_response( is_array( $log ) ? $log : array() );
	}

	/**
	 * Formats a WP_User into the Rolecake frontend schema.
	 *
	 * @param WP_User  $user     WordPress user object.
	 * @param WP_Roles $wp_roles WordPress roles registry.
	 * @return array<string, mixed>
	 */
	private function format_user_record( WP_User $user, WP_Roles $wp_roles ): array {
		$user_roles   = array_values( $user->roles );
		$primary_role = $user_roles[0] ?? 'subscriber';
		$extra_roles  = array_slice( $user_roles, 1 );

		$grant_caps = array();
		$deny_caps  = array();
		foreach ( $user->caps as $key => $granted ) {
			if ( $wp_roles->is_role( (string) $key ) ) {
				continue;
			}
			if ( $granted ) {
				$grant_caps[] = (string) $key;
			} else {
				$deny_caps[] = (string) $key;
			}
		}

		return array(
			'id'          => (string) $user->ID,
			'name'        => $user->display_name ? $user->display_name : $user->user_login,
			'username'    => $user->user_login,
			'email'       => $user->user_email,
			'primaryRole' => $primary_role,
			'extraRoles'  => $extra_roles,
			'grantCaps'   => $grant_caps,
			'denyCaps'    => $deny_caps,
			'lastActive'  => $user->user_registered ? substr( $user->user_registered, 0, 10 ) : '—',
		);
	}

	/**
	 * Saves a role description in the rolecake_role_meta option.
	 *
	 * @param string $slug Role slug.
	 * @param string $desc Role description.
	 * @return void
	 */
	private function save_role_description( string $slug, string $desc ): void {
		$role_meta = get_option( 'rolecake_role_meta', array() );
		if ( ! is_array( $role_meta ) ) {
			$role_meta = array();
		}
		$role_meta[ $slug ] = array( 'desc' => $desc );
		update_option( 'rolecake_role_meta', $role_meta, false );
	}

	/**
	 * Appends a role or user mutation record to the audit log option.
	 *
	 * @param string                  $action          Human-readable action label.
	 * @param string                  $target          Target label.
	 * @param array<string, array>    $diff            Added and removed capabilities.
	 * @param string                  $note            Optional change note.
	 * @param string|null             $role_slug       Optional role slug for rollback support.
	 * @param array<int, string>|null $snapshot_before Optional previous capability list for rollback.
	 * @return void
	 */
	private function append_audit_log(
		string $action,
		string $target,
		array $diff,
		string $note = '',
		?string $role_slug = null,
		?array $snapshot_before = null
	): void {
		$log = get_option( 'rolecake_audit_log', array() );
		if ( ! is_array( $log ) ) {
			$log = array();
		}

		$user  = wp_get_current_user();
		$entry = array(
			'id'        => wp_generate_uuid4(),
			'timestamp' => gmdate( 'c' ),
			'actor'     => sprintf( '%s (%s)', $user->display_name, $user->user_login ),
			'action'    => $action,
			'target'    => $target,
			'note'      => $note,
			'diff'      => $diff,
		);

		if ( null !== $role_slug ) {
			$entry['roleSlug'] = $role_slug;
		}
		if ( null !== $snapshot_before ) {
			$entry['snapshotBefore'] = $snapshot_before;
		}

		array_unshift( $log, $entry );
		update_option( 'rolecake_audit_log', array_slice( $log, 0, 200 ), false );
	}
}
