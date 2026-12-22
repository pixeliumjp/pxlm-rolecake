<?php
/**
 * Rolecake GitHub Plugin Updater.
 *
 * Mirrors the Tomori Hub update architecture using inc2734/wp-github-plugin-updater,
 * manual update-check action link on the Plugins screen, and optional GitHub token support.
 *
 * @package PxlmRolecake
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Handles automatic and manual plugin updates from GitHub Releases.
 */
class Rolecake_Updater {

	/**
	 * GitHub repository owner.
	 *
	 * @var string
	 */
	private const GITHUB_OWNER = 'pixeliumjp';

	/**
	 * GitHub repository name.
	 *
	 * @var string
	 */
	private const GITHUB_REPO = 'pxlm-rolecake';

	/**
	 * Singleton instance.
	 *
	 * @var Rolecake_Updater|null
	 */
	private static ?Rolecake_Updater $instance = null;

	/**
	 * GitHub Plugin Updater bootstrap instance.
	 *
	 * @var \Inc2734\WP_GitHub_Plugin_Updater\Bootstrap|null
	 */
	private $updater = null;

	/**
	 * Returns the singleton instance.
	 *
	 * @return Rolecake_Updater
	 */
	public static function get_instance(): Rolecake_Updater {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	/**
	 * Constructor.
	 */
	private function __construct() {
		$this->init_updater();
		$this->init_hooks();
	}

	/**
	 * Initializes the GitHub Plugin Updater for admin screens and WP-Cron.
	 *
	 * @return void
	 */
	private function init_updater(): void {
		if ( ! ( is_admin() || wp_doing_cron() ) ) {
			return;
		}

		if ( ! class_exists( '\Inc2734\WP_GitHub_Plugin_Updater\Bootstrap' ) ) {
			return;
		}

		$this->setup_github_updater_filters();

		$this->updater = new \Inc2734\WP_GitHub_Plugin_Updater\Bootstrap(
			ROLECAKE_BASENAME,
			self::GITHUB_OWNER,
			self::GITHUB_REPO
		);
	}

	/**
	 * Registers admin hooks for plugin row actions and update-check notices.
	 *
	 * @return void
	 */
	private function init_hooks(): void {
		if ( ! is_admin() ) {
			return;
		}

		add_filter( 'plugin_action_links_' . ROLECAKE_BASENAME, array( $this, 'add_settings_link' ) );
		add_filter( 'plugin_action_links_' . ROLECAKE_BASENAME, array( $this, 'add_update_check_button' ), 9 );
		add_filter( 'network_admin_plugin_action_links_' . ROLECAKE_BASENAME, array( $this, 'add_update_check_button' ) );
		add_action( 'admin_footer-plugins.php', array( $this, 'render_update_check_form' ) );
		add_action( 'admin_post_rolecake_check_update', array( $this, 'handle_update_check' ) );
		add_action( 'all_admin_notices', array( $this, 'show_update_check_notice' ) );
	}

	/**
	 * Adds a link to the Rolecake admin page on the Plugins screen.
	 *
	 * @param array<int|string, string> $links Existing plugin action links.
	 * @return array<int|string, string>
	 */
	public function add_settings_link( array $links ): array {
		$settings_link = '<a href="' . esc_url( admin_url( 'users.php?page=pxlm-rolecake' ) ) . '">'
			. esc_html__( 'ロールを管理', 'pxlm-rolecake' ) . '</a>';
		array_unshift( $links, $settings_link );

		return $links;
	}

	/**
	 * Determines whether the current user can trigger a manual update check.
	 *
	 * @return bool
	 */
	public function can_check_update(): bool {
		return current_user_can( 'update_plugins' ) && null !== $this->updater;
	}

	/**
	 * Adds a "Check for updates" button to the plugin row on the Plugins screen.
	 *
	 * @param array<int|string, string> $links Existing plugin action links.
	 * @return array<int|string, string>
	 */
	public function add_update_check_button( array $links ): array {
		if ( ! $this->can_check_update() ) {
			return $links;
		}

		$button = '<button type="submit" class="button-link" form="rolecake-check-update" aria-label="'
			. esc_attr__( 'Rolecake の更新を確認', 'pxlm-rolecake' ) . '">'
			. esc_html__( '更新を確認', 'pxlm-rolecake' ) . '</button>';

		return array( 'rolecake_check_update' => $button ) + $links;
	}

	/**
	 * Renders a standalone POST form outside the Plugins list bulk-action form.
	 *
	 * @return void
	 */
	public function render_update_check_form(): void {
		if ( ! $this->can_check_update() ) {
			return;
		}
		?>
		<form id="rolecake-check-update" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="rolecake_check_update">
			<?php wp_nonce_field( 'rolecake_check_update', '_wpnonce', false ); ?>
		</form>
		<?php
	}

	/**
	 * Handles authorized manual update checks and redirects back to the Plugins list.
	 *
	 * @return void
	 */
	public function handle_update_check(): void {
		$method = sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ?? '' ) );
		if ( 'POST' !== $method || ! $this->can_check_update() ) {
			wp_die(
				esc_html__( 'プラグインを更新する権限がありません。', 'pxlm-rolecake' ),
				'',
				array( 'response' => 403 )
			);
		}

		check_admin_referer( 'rolecake_check_update' );

		$status = $this->refresh_plugin_update();
		$url    = is_multisite() ? network_admin_url( 'plugins.php' ) : admin_url( 'plugins.php' );

		wp_safe_redirect( add_query_arg( 'rolecake_update_check', $status, $url ), 303 );
		exit;
	}

	/**
	 * Clears cached GitHub release data and refreshes Rolecake's entry in update_plugins.
	 *
	 * @return string One of 'available', 'current', 'unavailable', or 'failed'.
	 */
	public function refresh_plugin_update(): string {
		if ( null === $this->updater ) {
			return 'failed';
		}

		$releases = new \Inc2734\WP_GitHub_Plugin_Updater\App\Model\GitHubReleases(
			ROLECAKE_BASENAME,
			self::GITHUB_OWNER,
			self::GITHUB_REPO
		);
		$releases->delete_transient();
		$release = $releases->get();

		if ( is_wp_error( $release ) || ! is_object( $release ) ) {
			return 'failed';
		}

		$tag = get_object_vars( $release )['tag_name'] ?? '';
		if ( ! is_string( $tag ) || ! preg_match( '/^v?[0-9]+(?:\.[0-9]+)+$/D', $tag ) ) {
			return 'failed';
		}

		// Preserve other plugins' update metadata and re-evaluate Rolecake's entry.
		$cached  = get_site_transient( 'update_plugins' );
		$updates = is_object( $cached ) ? clone $cached : new stdClass();
		unset( $updates->response[ ROLECAKE_BASENAME ], $updates->no_update[ ROLECAKE_BASENAME ] );
		set_site_transient( 'update_plugins', $updates );

		$updates = get_site_transient( 'update_plugins' );
		if ( isset( $updates->response[ ROLECAKE_BASENAME ] ) ) {
			return 'available';
		}

		$latest_version = str_starts_with( $tag, 'v' ) ? substr( $tag, 1 ) : $tag;
		return version_compare( $latest_version, ROLECAKE_VERSION, '>' ) ? 'unavailable' : 'current';
	}

	/**
	 * Maps an update-check result code to a notice message and type.
	 *
	 * @param string $status Update check status code.
	 * @return array{message: string, status: string}|array{}
	 */
	private function get_update_check_notice( string $status ): array {
		$notices = array(
			'available'   => array(
				__( 'Rolecake の新しいバージョンが利用できます。プラグイン一覧の更新リンクからアップデートしてください。', 'pxlm-rolecake' ),
				'info',
			),
			'current'     => array(
				__( 'Rolecake は最新バージョンです。', 'pxlm-rolecake' ),
				'success',
			),
			'unavailable' => array(
				__( 'Rolecake の新しいリリースは存在しますが、このサイトでは更新対象として利用できません。', 'pxlm-rolecake' ),
				'warning',
			),
			'failed'      => array(
				__( 'Rolecake の更新を確認できませんでした。GitHub への接続設定を確認して再度お試しください。', 'pxlm-rolecake' ),
				'error',
			),
		);

		if ( ! isset( $notices[ $status ] ) ) {
			return array();
		}

		list( $message, $type ) = $notices[ $status ];

		return array(
			'message' => $message,
			'status'  => $type,
		);
	}

	/**
	 * Displays the result notice after a manual update check on the Plugins screen.
	 *
	 * @return void
	 */
	public function show_update_check_notice(): void {
		$screen = get_current_screen();
		if ( ! $screen || ! in_array( $screen->base, array( 'plugins', 'plugins-network' ), true ) || ! current_user_can( 'update_plugins' ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Reads a fixed notice status code after redirect.
		$status = isset( $_GET['rolecake_update_check'] ) && is_string( $_GET['rolecake_update_check'] )
			// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Reads a fixed notice status code after redirect.
			? sanitize_key( wp_unslash( $_GET['rolecake_update_check'] ) )
			: '';

		$notice = $this->get_update_check_notice( $status );
		if ( ! empty( $notice ) ) {
			wp_admin_notice(
				esc_html( $notice['message'] ),
				array(
					'type'        => $notice['status'],
					'dismissible' => true,
				)
			);
		}
	}

	/**
	 * Returns an optional GitHub token defined via constant for private repos or higher API limits.
	 *
	 * @return string
	 */
	private function get_github_token(): string {
		if ( defined( 'ROLECAKE_GITHUB_TOKEN' ) && ROLECAKE_GITHUB_TOKEN ) {
			return trim( (string) ROLECAKE_GITHUB_TOKEN );
		}

		return '';
	}

	/**
	 * Configures optional GitHub API authentication filters matching Tomori Hub.
	 *
	 * @return void
	 */
	private function setup_github_updater_filters(): void {
		$token = $this->get_github_token();
		if ( '' === $token ) {
			return;
		}

		add_filter(
			'inc2734_github_plugin_updater_requester_args',
			function ( $args, $url, $user_name, $repository ) use ( $token ) {
				if ( self::GITHUB_OWNER !== $user_name || self::GITHUB_REPO !== $repository || ! self::is_github_api_url( (string) $url ) ) {
					return $args;
				}

				if ( empty( $args['headers'] ) || ! is_array( $args['headers'] ) ) {
					$args['headers'] = array();
				}

				$args['headers']['Authorization'] = 'Bearer ' . $token;
				$args['headers']['Accept']        = 'application/vnd.github+json';

				return $args;
			},
			10,
			4
		);

		add_filter(
			'inc2734_github_plugin_updater_zip_url_' . self::GITHUB_OWNER . '/' . self::GITHUB_REPO,
			function ( $url, $user_name, $repository, $tag_name ) use ( $token ) {
				$cache_key = 'rolecake_asset_url_' . sanitize_key( (string) $tag_name );
				$cached    = get_transient( $cache_key );
				if ( false !== $cached ) {
					return $cached;
				}

				$api_url = sprintf(
					'https://api.github.com/repos/%s/%s/releases/tags/%s',
					rawurlencode( (string) $user_name ),
					rawurlencode( (string) $repository ),
					rawurlencode( (string) $tag_name )
				);

				$response = wp_remote_get(
					$api_url,
					array(
						'headers' => array(
							'Authorization' => 'Bearer ' . $token,
							'Accept'        => 'application/vnd.github+json',
						),
						'timeout' => 5,
					)
				);

				if ( is_wp_error( $response ) || 200 !== wp_remote_retrieve_response_code( $response ) ) {
					return $url;
				}

				$body = json_decode( wp_remote_retrieve_body( $response ) );
				if ( ! empty( $body->assets[0]->id ) ) {
					$asset_url = sprintf(
						'https://api.github.com/repos/%s/%s/releases/assets/%d',
						rawurlencode( (string) $user_name ),
						rawurlencode( (string) $repository ),
						(int) $body->assets[0]->id
					);
					set_transient( $cache_key, $asset_url, HOUR_IN_SECONDS );

					return $asset_url;
				}

				return $url;
			},
			10,
			4
		);

		add_filter(
			'http_request_args',
			function ( $args, $url ) use ( $token ) {
				if ( ! self::is_github_api_url( (string) $url, true ) ) {
					return $args;
				}

				if ( empty( $args['headers'] ) || ! is_array( $args['headers'] ) ) {
					$args['headers'] = array();
				}

				$args['headers']['Authorization'] = 'Bearer ' . $token;
				$args['headers']['Accept']        = 'application/octet-stream';

				return $args;
			},
			10,
			2
		);
	}

	/**
	 * Verifies that a URL targets the Rolecake GitHub API repository over HTTPS.
	 *
	 * @param string $url        Request URL.
	 * @param bool   $asset_only Whether to restrict to release asset URLs only.
	 * @return bool
	 */
	private static function is_github_api_url( string $url, bool $asset_only = false ): bool {
		$parts = wp_parse_url( $url );
		if (
			! is_array( $parts )
			|| 'https' !== ( $parts['scheme'] ?? '' )
			|| 'api.github.com' !== ( $parts['host'] ?? '' )
			|| isset( $parts['user'] )
			|| isset( $parts['pass'] )
			|| ( isset( $parts['port'] ) && 443 !== $parts['port'] )
		) {
			return false;
		}

		$path   = $parts['path'] ?? '';
		$prefix = '/repos/' . self::GITHUB_OWNER . '/' . self::GITHUB_REPO;

		if ( $asset_only ) {
			return (bool) preg_match( '#^' . preg_quote( $prefix, '#' ) . '/releases/assets/[0-9]+$#', $path );
		}

		return str_starts_with( $path, $prefix . '/' );
	}
}
