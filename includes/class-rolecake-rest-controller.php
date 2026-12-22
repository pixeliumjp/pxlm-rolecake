<?php
/**
 * Rolecake REST API Controller.
 *
 * Exposes safe, capability-checked endpoints under rolecake/v1 for reading
 * and mutating WordPress roles, capabilities, and audit logs.
 *
 * @package PxlmRolecake
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST controller for managing WordPress roles, capabilities, and audit logs.
 */
class Rolecake_REST_Controller extends WP_REST_Controller {

	/**
	 * REST API namespace.
	 *
	 * @var string
	 */
	protected $namespace = 'rolecake/v1';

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
		$wp_roles = wp_roles();
		$items    = array();

		foreach ( $wp_roles->roles as $slug => $details ) {
			$caps    = array_keys( array_filter( $details['capabilities'] ?? array() ) );
			$items[] = array(
				'slug'        => $slug,
				'name'        => translate_user_role( $details['name'] ),
				'isCore'      => in_array( $slug, array( 'administrator', 'editor', 'author', 'contributor', 'subscriber' ), true ),
				'isProtected' => 'administrator' === $slug,
				'caps'        => $caps,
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
		$caps = array_map( 'sanitize_key', (array) $request->get_param( 'caps' ) );

		if ( '' === $slug || '' === $name ) {
			return new WP_Error(
				'rolecake_invalid_role',
				__( 'ロール名とスラッグは必須です。', 'pxlm-rolecake' ),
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

		$this->append_audit_log(
			'create_role',
			$slug,
			array(
				'added'   => $caps,
				'removed' => array(),
			)
		);

		return rest_ensure_response(
			array(
				'slug' => $slug,
				'name' => $name,
				'caps' => $caps,
			)
		);
	}

	/**
	 * Updates granted capabilities for an existing role.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Diff summary response or error.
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

		$next_caps = array_unique( array_map( 'sanitize_key', (array) $request->get_param( 'caps' ) ) );
		$prev_caps = array_keys( array_filter( $role->capabilities ) );

		$added   = array_values( array_diff( $next_caps, $prev_caps ) );
		$removed = array_values( array_diff( $prev_caps, $next_caps ) );

		foreach ( $added as $cap ) {
			$role->add_cap( $cap, true );
		}
		foreach ( $removed as $cap ) {
			$role->remove_cap( $cap );
		}

		$this->append_audit_log(
			'update_role',
			$slug,
			array(
				'added'   => $added,
				'removed' => $removed,
			)
		);

		return rest_ensure_response(
			array(
				'slug'    => $slug,
				'added'   => $added,
				'removed' => $removed,
			)
		);
	}

	/**
	 * Deletes a custom WordPress role.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return WP_REST_Response|WP_Error Deletion response or error.
	 */
	public function delete_role( WP_REST_Request $request ) {
		$slug = sanitize_key( (string) $request['slug'] );
		if ( in_array( $slug, array( 'administrator', 'editor', 'author', 'contributor', 'subscriber' ), true ) ) {
			return new WP_Error(
				'rolecake_core_role',
				__( 'WordPress標準ロールは削除できません。', 'pxlm-rolecake' ),
				array( 'status' => 403 )
			);
		}

		remove_role( $slug );

		$this->append_audit_log(
			'delete_role',
			$slug,
			array(
				'added'   => array(),
				'removed' => array(),
			)
		);

		return rest_ensure_response( array( 'deleted' => $slug ) );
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
	 * Appends a role mutation record to the audit log option.
	 *
	 * @param string               $action Action identifier.
	 * @param string               $target Target role slug.
	 * @param array<string, array> $diff   Added and removed capabilities.
	 */
	private function append_audit_log( string $action, string $target, array $diff ): void {
		$log  = get_option( 'rolecake_audit_log', array() );
		$user = wp_get_current_user();

		array_unshift(
			$log,
			array(
				'id'        => wp_generate_uuid4(),
				'timestamp' => gmdate( 'c' ),
				'actor'     => $user->display_name . ' (' . $user->user_login . ')',
				'action'    => $action,
				'target'    => $target,
				'diff'      => $diff,
			)
		);

		update_option( 'rolecake_audit_log', array_slice( $log, 0, 200 ), false );
	}
}
