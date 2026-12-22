<?php
/**
 * Plugin Name:       Rolecake
 * Plugin URI:        https://github.com/pixeliumjp/pxlm-rolecake
 * Description:       @wordpress/dataviews・@wordpress/components・@wordpress/ui で構築された現代版 WordPress ロール＆権限管理プラグイン。差分プレビュー、高リスク権限警告、ロール比較、ユーザー個別権限オーバーライド、監査ログ、PHP/WP-CLI出力に対応。
 * Version:           1.0.0
 * Requires at least: 6.8
 * Tested up to:      7.2
 * Requires PHP:      8.0
 * Author:            Pixelium Inc.
 * Author URI:        https://pixelium.jp/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       pxlm-rolecake
 *
 * @package PxlmRolecake
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'ROLECAKE_VERSION', '1.0.0' );
define( 'ROLECAKE_PATH', plugin_dir_path( __FILE__ ) );
define( 'ROLECAKE_URL', plugin_dir_url( __FILE__ ) );
define( 'ROLECAKE_BASENAME', plugin_basename( __FILE__ ) );

if ( file_exists( ROLECAKE_PATH . 'vendor/autoload.php' ) ) {
	require_once ROLECAKE_PATH . 'vendor/autoload.php';
}

require_once ROLECAKE_PATH . 'includes/class-rolecake-rest-controller.php';
require_once ROLECAKE_PATH . 'includes/class-rolecake-updater.php';

/**
 * Bootstraps the Rolecake GitHub plugin updater.
 */
function rolecake_init_updater(): void {
	Rolecake_Updater::get_instance();
}
add_action( 'plugins_loaded', 'rolecake_init_updater' );

/**
 * Registers the Rolecake admin page under the Users menu.
 */
function rolecake_register_admin_menu(): void {
	add_users_page(
		__( 'Rolecake — ロールと権限', 'pxlm-rolecake' ),
		__( 'Rolecake', 'pxlm-rolecake' ),
		'manage_options',
		'pxlm-rolecake',
		'rolecake_render_admin_page'
	);
}
add_action( 'admin_menu', 'rolecake_register_admin_menu' );

/**
 * Renders the root container for the Rolecake React application.
 */
function rolecake_render_admin_page(): void {
	echo '<div class="wrap"><div id="rolecake-root"></div></div>';
}

/**
 * Enqueues compiled Rolecake admin styles and scripts.
 *
 * @param string $hook_suffix Current admin page hook suffix.
 */
function rolecake_enqueue_admin_assets( string $hook_suffix ): void {
	if ( 'users_page_pxlm-rolecake' !== $hook_suffix ) {
		return;
	}

	$asset_dir = ROLECAKE_PATH . 'build/assets/';
	$asset_url = ROLECAKE_URL . 'build/assets/';

	if ( is_dir( $asset_dir ) ) {
		$css_files = glob( $asset_dir . '*.css' );
		if ( is_array( $css_files ) ) {
			foreach ( $css_files as $css_file ) {
				wp_enqueue_style(
					'pxlm-rolecake-' . md5( $css_file ),
					$asset_url . basename( $css_file ),
					array(),
					ROLECAKE_VERSION
				);
			}
		}

		$js_files = glob( $asset_dir . '*.js' );
		if ( is_array( $js_files ) ) {
			foreach ( $js_files as $js_file ) {
				wp_enqueue_script_module(
					'pxlm-rolecake-app',
					$asset_url . basename( $js_file ),
					array(),
					ROLECAKE_VERSION
				);
			}
		}
	}

	$boot_data = wp_json_encode(
		array(
			'restUrl' => esc_url_raw( rest_url( 'rolecake/v1/' ) ),
			'nonce'   => wp_create_nonce( 'wp_rest' ),
			'site'    => get_bloginfo( 'name' ),
		)
	);

	wp_add_inline_script(
		'pxlm-rolecake-app',
		'window.rolecakeBoot = ' . $boot_data . ';',
		'before'
	);
}
add_action( 'admin_enqueue_scripts', 'rolecake_enqueue_admin_assets' );

/**
 * Registers Rolecake REST API endpoints.
 */
function rolecake_register_rest_routes(): void {
	$controller = new Rolecake_REST_Controller();
	$controller->register_routes();
}
add_action( 'rest_api_init', 'rolecake_register_rest_routes' );
