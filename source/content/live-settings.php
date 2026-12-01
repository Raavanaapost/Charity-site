<?php
/**
 * Settings for the live RaavanaaPost at raavanaapost.raavanaa.org.
 * Run after load-news.php:  wp eval-file live-settings.php
 */

// Pages the live site doesn't use yet: requests go to raavanaa.org's own form,
// contact goes to raavanaa.org, and there is no morning email yet.
foreach ( array( 'brief', 'report', 'contact' ) as $key ) {
	foreach ( get_posts( array( 'post_type' => 'page', 'meta_key' => 'rp_page', 'meta_value' => $key, 'numberposts' => -1, 'post_status' => 'any' ) ) as $p ) {
		wp_delete_post( $p->ID, true );
	}
}

// Footer "About us" links.
$locations = get_theme_mod( 'nav_menu_locations', array() );
if ( ! empty( $locations['footer'] ) ) {
	wp_delete_nav_menu( $locations['footer'] );
}
$menu = wp_create_nav_menu( 'About links ' . wp_rand( 100, 999 ) );
foreach ( array( 'about', 'promise' ) as $key ) {
	$p = get_posts( array( 'post_type' => 'page', 'meta_key' => 'rp_page', 'meta_value' => $key, 'numberposts' => 1 ) );
	if ( $p ) {
		wp_update_nav_menu_item( $menu, 0, array( 'menu-item-object-id' => $p[0]->ID, 'menu-item-object' => 'page', 'menu-item-type' => 'post_type', 'menu-item-status' => 'publish' ) );
	}
}
wp_update_nav_menu_item( $menu, 0, array( 'menu-item-title' => 'Contact us', 'menu-item-url' => 'https://raavanaa.org/contact', 'menu-item-type' => 'custom', 'menu-item-status' => 'publish' ) );
wp_update_nav_menu_item( $menu, 0, array( 'menu-item-title' => 'Privacy and child safety', 'menu-item-url' => 'https://raavanaa.org/privacy', 'menu-item-type' => 'custom', 'menu-item-status' => 'publish' ) );
$locations['footer'] = $menu;
set_theme_mod( 'nav_menu_locations', $locations );

set_theme_mod( 'rp_report_url', 'https://raavanaa.org/spark' ); // Same place as raavanaa.org's own "Submit a need" button (17 Nov 2026).
set_theme_mod( 'rp_coming_soon', false ); // raavanaa.org is open (15 Nov 2026): links go to the real pages, no "Coming soon" tags
set_theme_mod( 'rp_partner_url', 'https://raavanaa.org' );
set_theme_mod( 'rp_partner_title', 'Be part of the next day of joy' );
set_theme_mod( 'rp_partner_text', 'Every story here began with a need. See the days that are waiting on raavanaa.org, and help make the next one happen.' );
set_theme_mod( 'rp_partner_button', 'Visit raavanaa.org' );
set_theme_mod( 'rp_mostread_title', "Editor's picks" );

update_option( 'blogname', 'RaavanaaPost' );
update_option( 'blogdescription', 'Community needs. Real impact.' );
update_option( 'date_format', 'j F Y' );
update_option( 'time_format', 'g:i a' );
update_option( 'show_on_front', 'posts' );

WP_CLI::success( 'Live settings applied.' );

// Raavanaa Villages section on the front page (1 Dec 2026). On this branch only (rp-villages): the village pages on
// raavanaa.org are still draft-only, so do not publish this to the live site before Raavanaa Villages is released.
set_theme_mod( 'rp_villages_on', true );
