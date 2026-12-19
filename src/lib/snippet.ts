/**
 * Rank Math and Yoast keep their SEO fields (focus keyword, description) out of WordPress's REST API,
 * so outside tools cannot save them. This small snippet, installed once, registers those fields.
 * It only allows people who can already edit posts, and only for the SEO plugin's own fields.
 */
export const SEO_SNIPPET = `add_action( 'init', function () {
	$keys = array(
		'rank_math_title', 'rank_math_description', 'rank_math_focus_keyword',
		'_yoast_wpseo_title', '_yoast_wpseo_metadesc', '_yoast_wpseo_focuskw',
	);
	foreach ( $keys as $key ) {
		register_post_meta( 'post', $key, array(
			'show_in_rest'  => true,
			'single'        => true,
			'type'          => 'string',
			'auth_callback' => function () { return current_user_can( 'edit_posts' ); },
		) );
	}
} );`;
