<?php
/**
 * Agent readiness for Just Good.
 *
 * - Content-Signal line in robots.txt
 * - Complete Organization structured data (contact, logo, sameAs)
 * - Markdown versions of pages for agents that ask for text/markdown
 * - A small, public, read-only MCP server (Streamable HTTP, JSON-RPC) plus its server card
 * - WebMCP tool registration data for in-browser agents
 *
 * Everything here exposes only content that is already public on the site.
 *
 * @package JustGood
 */

defined( 'ABSPATH' ) || exit;

/* ==========================================================================
   Settings (override with update_option; defaults are used when unset)
   ========================================================================== */

/**
 * Public contact email. Change with: update_option( 'jg_contact_email', 'you@example.com' ).
 *
 * @return string
 */
function jg_contact_email() {
	$email = get_option( 'jg_contact_email', 'hello@justgoodworld.com' );
	return is_email( $email ) ? $email : 'hello@justgoodworld.com';
}

/**
 * Social and directory profile URLs for the Organization sameAs list.
 * Set with update_option( 'jg_same_as', array( 'https://...' ) ). Empty until real profiles exist.
 *
 * @return string[]
 */
function jg_same_as() {
	$urls = get_option( 'jg_same_as', array() );
	if ( is_string( $urls ) ) {
		$urls = preg_split( '/\s+/', trim( $urls ) );
	}
	$urls = array_map( 'esc_url_raw', (array) $urls );
	return array_values( array_filter( array_unique( $urls ), fn( $u ) => 0 === strpos( $u, 'https://' ) ) );
}

/**
 * Content-Signal value for robots.txt. Change with update_option( 'jg_content_signal', '...' ).
 *
 * @return string
 */
function jg_content_signal() {
	return trim( (string) get_option( 'jg_content_signal', 'search=yes, ai-input=yes, ai-train=no' ) );
}

/**
 * Absolute URL of the MCP endpoint.
 *
 * @return string
 */
function jg_mcp_endpoint() {
	return rest_url( 'justgood/v1/mcp' );
}

/* ==========================================================================
   1. robots.txt Content-Signal
   ========================================================================== */

/**
 * Add a Content-Signal line to the default (User-agent: *) group.
 *
 * @param string $output Robots.txt body.
 * @param bool   $public Whether the site is public.
 * @return string
 */
function jg_robots_content_signal( $output, $public ) {
	if ( ! $public || false !== stripos( $output, 'Content-Signal:' ) ) {
		return $output;
	}
	$line = 'Content-Signal: ' . jg_content_signal();
	if ( preg_match( '/^User-agent:\s*\*\s*$/mi', $output, $m, PREG_OFFSET_CAPTURE ) ) {
		$pos = $m[0][1] + strlen( $m[0][0] );
		return substr( $output, 0, $pos ) . "\n" . $line . substr( $output, $pos );
	}
	return "User-agent: *\n" . $line . "\n\n" . $output;
}
add_filter( 'robots_txt', 'jg_robots_content_signal', 99999, 2 );

/* ==========================================================================
   2 + 3 + 4. Organization schema: contact, logo, sameAs
   ========================================================================== */

/**
 * Complete the Organization node that Rank Math outputs.
 *
 * @param array $data Rank Math JSON-LD graph.
 * @return array
 */
function jg_organization_schema( $data ) {
	if ( ! is_array( $data ) ) {
		return $data;
	}
	foreach ( $data as $key => $node ) {
		if ( ! is_array( $node ) ) {
			continue;
		}
		$type = $node['@type'] ?? '';
		$is   = is_array( $type ) ? in_array( 'Organization', $type, true ) : 'Organization' === $type;
		if ( ! $is ) {
			continue;
		}
		$icon                = get_site_icon_url( 512 );
		$node['name']        = get_bloginfo( 'name' );
		$node['url']         = home_url( '/' );
		$node['description'] = 'Just Good is an online magazine with useful stories about travel, health, tech and everyday advice.';
		$node['slogan']      = get_bloginfo( 'description' );
		$node['email']       = jg_contact_email();
		if ( $icon ) {
			$node['logo']  = array(
				'@type'      => 'ImageObject',
				'@id'        => home_url( '/#logo' ),
				'url'        => $icon,
				'contentUrl' => $icon,
				'width'      => 512,
				'height'     => 512,
				'caption'    => get_bloginfo( 'name' ),
			);
			$node['image'] = array( '@id' => home_url( '/#logo' ) );
		}
		$node['contactPoint'] = array(
			array(
				'@type'             => 'ContactPoint',
				'contactType'       => 'customer support',
				'email'             => jg_contact_email(),
				'url'               => home_url( '/contact/' ),
				'availableLanguage' => 'English',
			),
		);
		$node['knowsAbout']   = array( 'Travel', 'Health and fitness', 'Consumer technology', 'Personal advice' );
		$same                 = jg_same_as();
		if ( $same ) {
			$node['sameAs'] = $same;
		}
		$data[ $key ] = $node;
	}
	return $data;
}
add_filter( 'rank_math/json_ld', 'jg_organization_schema', 99 );

/* ==========================================================================
   5. Markdown for agents
   ========================================================================== */

/**
 * Convert one DOM node (and its children) to Markdown.
 *
 * @param DOMNode $n Node.
 * @return string
 */
function jg_md_node( $n ) {
	if ( XML_TEXT_NODE === $n->nodeType || XML_CDATA_SECTION_NODE === $n->nodeType ) {
		return preg_replace( '/\s+/', ' ', $n->nodeValue );
	}
	if ( ! ( $n instanceof DOMElement ) ) {
		return '';
	}
	$tag = strtolower( $n->nodeName );
	switch ( $tag ) {
		case 'script':
		case 'style':
		case 'noscript':
		case 'svg':
		case 'iframe':
		case 'form':
		case 'button':
		case 'nav':
		case 'template':
			return '';
		case 'h1':
		case 'h2':
		case 'h3':
		case 'h4':
		case 'h5':
		case 'h6':
			$text = trim( jg_md_children( $n ) );
			return '' === $text ? '' : "\n\n" . str_repeat( '#', (int) substr( $tag, 1 ) ) . ' ' . $text . "\n\n";
		case 'p':
			$text = trim( jg_md_children( $n ) );
			return '' === $text ? '' : "\n\n" . $text . "\n\n";
		case 'br':
			return "  \n";
		case 'hr':
			return "\n\n---\n\n";
		case 'strong':
		case 'b':
			$text = trim( jg_md_children( $n ) );
			return '' === $text ? '' : '**' . $text . '**';
		case 'em':
		case 'i':
			$text = trim( jg_md_children( $n ) );
			return '' === $text ? '' : '*' . $text . '*';
		case 'code':
			return '`' . trim( $n->textContent ) . '`';
		case 'pre':
			return "\n\n```\n" . rtrim( $n->textContent ) . "\n```\n\n";
		case 'a':
			$text = trim( jg_md_children( $n ) );
			$href = trim( $n->getAttribute( 'href' ) );
			if ( '' === $href || 0 === strpos( $href, '#' ) || 0 === stripos( $href, 'javascript:' ) ) {
				return $text;
			}
			if ( 0 === strpos( $href, '/' ) && 0 !== strpos( $href, '//' ) ) {
				$href = home_url( $href );
			}
			return '' === $text ? '' : '[' . $text . '](' . $href . ')';
		case 'img':
			$src = $n->getAttribute( 'src' );
			return $src ? '![' . trim( $n->getAttribute( 'alt' ) ) . '](' . $src . ')' : '';
		case 'figcaption':
			$text = trim( jg_md_children( $n ) );
			return '' === $text ? '' : "\n\n*" . $text . "*\n\n";
		case 'ul':
		case 'ol':
			return "\n\n" . jg_md_list( $n, 'ol' === $tag, 0 ) . "\n";
		case 'blockquote':
			$inner = trim( jg_md_children( $n ) );
			if ( '' === $inner ) {
				return '';
			}
			return "\n\n> " . str_replace( "\n", "\n> ", $inner ) . "\n\n";
		case 'table':
			return jg_md_table( $n );
		case 'dt':
			return "\n\n**" . trim( jg_md_children( $n ) ) . "**\n";
		case 'dd':
			return trim( jg_md_children( $n ) ) . "\n";
		case 'div':
		case 'section':
		case 'article':
		case 'figure':
		case 'details':
		case 'summary':
			return "\n" . jg_md_children( $n ) . "\n";
		default:
			return jg_md_children( $n );
	}
}

/**
 * Convert all children of a node.
 *
 * @param DOMNode $n Node.
 * @return string
 */
function jg_md_children( $n ) {
	$out = '';
	foreach ( $n->childNodes as $child ) {
		$out .= jg_md_node( $child );
	}
	return $out;
}

/**
 * Convert a ul or ol to Markdown, nesting by indentation.
 *
 * @param DOMElement $list    List element.
 * @param bool       $ordered Whether ordered.
 * @param int        $depth   Nesting depth.
 * @return string
 */
function jg_md_list( $list, $ordered, $depth ) {
	$out = '';
	$i   = 0;
	$pad = str_repeat( '  ', $depth );
	foreach ( $list->childNodes as $li ) {
		if ( ! ( $li instanceof DOMElement ) || 'li' !== strtolower( $li->nodeName ) ) {
			continue;
		}
		++$i;
		$text   = '';
		$nested = '';
		foreach ( $li->childNodes as $c ) {
			if ( $c instanceof DOMElement && in_array( strtolower( $c->nodeName ), array( 'ul', 'ol' ), true ) ) {
				$nested .= jg_md_list( $c, 'ol' === strtolower( $c->nodeName ), $depth + 1 );
			} else {
				$text .= jg_md_node( $c );
			}
		}
		$text = trim( preg_replace( '/\s*\n\s*/', ' ', $text ) );
		$out .= $pad . ( $ordered ? $i . '. ' : '- ' ) . $text . "\n" . $nested;
	}
	return $out;
}

/**
 * Convert a table to a GitHub-style Markdown table.
 *
 * @param DOMElement $t Table element.
 * @return string
 */
function jg_md_table( $t ) {
	$rows = array();
	foreach ( $t->getElementsByTagName( 'tr' ) as $tr ) {
		$cells = array();
		foreach ( $tr->childNodes as $c ) {
			if ( $c instanceof DOMElement && in_array( strtolower( $c->nodeName ), array( 'th', 'td' ), true ) ) {
				$cells[] = str_replace( '|', '\\|', trim( preg_replace( '/\s+/', ' ', jg_md_children( $c ) ) ) );
			}
		}
		if ( $cells ) {
			$rows[] = $cells;
		}
	}
	if ( ! $rows ) {
		return '';
	}
	$w    = max( array_map( 'count', $rows ) );
	$line = fn( $r ) => '| ' . implode( ' | ', array_pad( $r, $w, '' ) ) . ' |';
	$out  = $line( $rows[0] ) . "\n|" . str_repeat( ' --- |', $w ) . "\n";
	foreach ( array_slice( $rows, 1 ) as $r ) {
		$out .= $line( $r ) . "\n";
	}
	return "\n\n" . $out . "\n";
}

/**
 * Convert an HTML fragment to Markdown.
 *
 * @param string $html HTML.
 * @return string
 */
function jg_html_to_markdown( $html ) {
	if ( '' === trim( (string) $html ) ) {
		return '';
	}
	$dom = new DOMDocument();
	libxml_use_internal_errors( true );
	$dom->loadHTML( '<?xml encoding="UTF-8"><div id="jg-root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD );
	libxml_clear_errors();
	$root = $dom->getElementsByTagName( 'div' )->item( 0 );
	if ( ! $root ) {
		return trim( wp_strip_all_tags( $html ) ) . "\n";
	}
	$md = jg_md_children( $root );
	$md = preg_replace( "/[ \t]+\n/", "\n", $md );
	$md = preg_replace( "/\n{3,}/", "\n\n", $md );
	return trim( $md ) . "\n";
}

/**
 * Whether this request prefers Markdown (Accept header, or ?format=md).
 *
 * @return bool
 */
function jg_wants_markdown() {
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( isset( $_GET['format'] ) && in_array( sanitize_key( wp_unslash( $_GET['format'] ) ), array( 'md', 'markdown' ), true ) ) {
		return true;
	}
	$accept = isset( $_SERVER['HTTP_ACCEPT'] ) ? strtolower( sanitize_text_field( wp_unslash( $_SERVER['HTTP_ACCEPT'] ) ) ) : '';
	if ( false === strpos( $accept, 'text/markdown' ) ) {
		return false;
	}
	$q = array(
		'md'   => 0.0,
		'html' => 0.0,
	);
	foreach ( explode( ',', $accept ) as $part ) {
		$bits = array_map( 'trim', explode( ';', $part ) );
		$type = array_shift( $bits );
		$qv   = 1.0;
		foreach ( $bits as $b ) {
			if ( preg_match( '/^q=([0-9.]+)$/', $b, $m ) ) {
				$qv = (float) $m[1];
			}
		}
		if ( 'text/markdown' === $type ) {
			$q['md'] = max( $q['md'], $qv );
		} elseif ( in_array( $type, array( 'text/html', 'application/xhtml+xml', '*/*', 'text/*' ), true ) ) {
			$q['html'] = max( $q['html'], $qv );
		}
	}
	return $q['md'] > 0 && $q['md'] >= $q['html'];
}

/**
 * One story as a Markdown list line.
 *
 * @param WP_Post $p Post.
 * @return string
 */
function jg_md_story_line( $p ) {
	$cat   = jg_primary_category( $p->ID );
	$title = html_entity_decode( get_the_title( $p ), ENT_QUOTES, 'UTF-8' );
	$meta  = ( $cat && 'uncategorized' !== $cat->slug ? $cat->name . ', ' : '' ) . get_the_date( 'M j, Y', $p );
	return '- [' . $title . '](' . get_permalink( $p ) . ') (' . $meta . '): ' . jg_dek( $p->ID, 28 ) . "\n";
}

/**
 * The agent-facing section that every Markdown page ends with.
 *
 * @return string
 */
function jg_md_footer() {
	return "\n---\n\n"
		. 'Just Good is an online magazine. Contact: [' . jg_contact_email() . '](mailto:' . jg_contact_email() . ")\n\n"
		. 'Agents: request any page with `Accept: text/markdown` for this format. Read-only MCP server: ' . jg_mcp_endpoint() . "\n";
}

/**
 * Markdown for a single post or page.
 *
 * @param WP_Post $post Post.
 * @return string
 */
function jg_md_for_post( $post ) {
	$cat   = 'post' === $post->post_type ? jg_primary_category( $post->ID ) : null;
	$title = html_entity_decode( get_the_title( $post ), ENT_QUOTES, 'UTF-8' );
	$md    = '# ' . $title . "\n\n";
	$dek   = has_excerpt( $post ) ? wp_strip_all_tags( $post->post_excerpt ) : '';
	if ( $dek ) {
		$md .= '> ' . $dek . "\n\n";
	}
	$meta = array();
	if ( 'post' === $post->post_type ) {
		$meta[] = 'By ' . get_the_author_meta( 'display_name', $post->post_author );
		if ( $cat && 'uncategorized' !== $cat->slug ) {
			$meta[] = 'Column: [' . $cat->name . '](' . get_category_link( $cat ) . ')';
		}
		$meta[] = 'Published ' . get_the_date( 'Y-m-d', $post );
		if ( get_the_modified_date( 'Y-m-d', $post ) !== get_the_date( 'Y-m-d', $post ) ) {
			$meta[] = 'Updated ' . get_the_modified_date( 'Y-m-d', $post );
		}
	}
	$meta[] = 'Source: ' . get_permalink( $post );
	$md    .= implode( ' | ', $meta ) . "\n\n";
	// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound
	$md .= jg_html_to_markdown( apply_filters( 'the_content', $post->post_content ) );
	return $md . jg_md_footer();
}

/**
 * Markdown for the homepage.
 *
 * @return string
 */
function jg_md_for_home() {
	$md  = '# ' . get_bloginfo( 'name' ) . "\n\n> " . get_bloginfo( 'description' ) . "\n\n";
	$md .= 'Just Good is an online magazine with useful stories about travel, health, tech and everyday advice.' . "\n\n";
	$md .= "## Columns\n\n";
	foreach ( jg_columns() as $slug ) {
		$c = get_category_by_slug( $slug );
		if ( $c ) {
			$md .= '- [' . $c->name . '](' . get_category_link( $c ) . '): ' . $c->description . ' (' . (int) $c->count . " stories)\n";
		}
	}
	$latest = get_posts(
		array(
			'numberposts'      => 12,
			'category__not_in' => array( (int) get_option( 'default_category' ) ),
		)
	);
	if ( $latest ) {
		$md .= "\n## Latest stories\n\n";
		foreach ( $latest as $p ) {
			$md .= jg_md_story_line( $p );
		}
	}
	$pages = get_pages( array( 'sort_column' => 'menu_order,post_title' ) );
	if ( $pages ) {
		$md .= "\n## About the site\n\n";
		foreach ( $pages as $pg ) {
			$md .= '- [' . html_entity_decode( get_the_title( $pg ), ENT_QUOTES, 'UTF-8' ) . '](' . get_permalink( $pg ) . ")\n";
		}
	}
	return $md . jg_md_footer();
}

/**
 * Markdown for archives and search results (the posts in the main query).
 *
 * @return string
 */
function jg_md_for_listing() {
	global $wp_query;
	if ( is_search() ) {
		$title = 'Search results for "' . get_search_query() . '"';
		$desc  = '';
	} else {
		$title = wp_strip_all_tags( get_the_archive_title() );
		$desc  = wp_strip_all_tags( get_the_archive_description() );
	}
	$md = '# ' . html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ) . "\n\n";
	if ( $desc ) {
		$md .= '> ' . $desc . "\n\n";
	}
	foreach ( $wp_query->posts as $p ) {
		$md .= jg_md_story_line( $p );
	}
	$paged = max( 1, (int) get_query_var( 'paged' ) );
	$max   = (int) $wp_query->max_num_pages;
	if ( $max > $paged ) {
		$md .= "\n[Next page](" . get_pagenum_link( $paged + 1 ) . ")\n";
	}
	return $md . jg_md_footer();
}

/**
 * Serve Markdown instead of HTML when an agent asks for it.
 */
function jg_serve_markdown() {
	if ( is_admin() || is_feed() || is_robots() || is_404() || is_trackback() || is_embed() || ! jg_wants_markdown() ) {
		return;
	}
	$md = null;
	if ( is_front_page() ) {
		$md = jg_md_for_home();
	} elseif ( is_singular() ) {
		$post = get_queried_object();
		if ( $post instanceof WP_Post && ! post_password_required( $post ) ) {
			$md = jg_md_for_post( $post );
		}
	} elseif ( is_archive() || is_search() || is_home() ) {
		$md = jg_md_for_listing();
	}
	if ( null === $md ) {
		return;
	}
	status_header( 200 );
	header( 'Content-Type: text/markdown; charset=utf-8' );
	header( 'Vary: Accept' );
	header( 'Content-Signal: ' . jg_content_signal() );
	header( 'X-Markdown-Tokens: ' . (int) ceil( strlen( $md ) / 4 ) );
	header( 'Cache-Control: public, max-age=300' );
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( isset( $_GET['format'] ) ) {
		header( 'X-Robots-Tag: noindex, follow' );
	}
	echo $md; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	exit;
}
add_action( 'template_redirect', 'jg_serve_markdown', 1 );

/**
 * Tell caches that the response depends on Accept.
 */
function jg_vary_accept() {
	if ( ! is_admin() ) {
		header( 'Vary: Accept', false );
	}
}
add_action( 'send_headers', 'jg_vary_accept' );

/**
 * <link rel="alternate" type="text/markdown"> on the homepage and singular pages.
 */
function jg_markdown_alternate_link() {
	$url = '';
	if ( is_front_page() ) {
		$url = home_url( '/' );
	} elseif ( is_singular() ) {
		$url = get_permalink();
	}
	if ( $url ) {
		printf( '<link rel="alternate" type="text/markdown" href="%s">' . "\n", esc_url( add_query_arg( 'format', 'md', $url ) ) );
	}
}
add_action( 'wp_head', 'jg_markdown_alternate_link', 2 );

/* ==========================================================================
   MCP server (read-only, public)
   ========================================================================== */

/**
 * Tool definitions shared by the MCP server, the server card and WebMCP.
 *
 * @return array[]
 */
function jg_agent_tools() {
	$limit  = array(
		'type'        => 'integer',
		'minimum'     => 1,
		'maximum'     => 10,
		'default'     => 5,
		'description' => 'How many stories to return (1 to 10).',
	);
	$column = array(
		'type'        => 'string',
		'enum'        => jg_columns(),
		'description' => 'Optional column to limit results to.',
	);
	$ro     = array(
		'readOnlyHint'    => true,
		'destructiveHint' => false,
		'idempotentHint'  => true,
		'openWorldHint'   => false,
	);
	return array(
		array(
			'name'        => 'list_columns',
			'title'       => 'List columns',
			'description' => 'List the four columns of Just Good (Travel, Health, Tech, Advice) with a description, URL and story count.',
			'inputSchema' => array(
				'type'                 => 'object',
				'properties'           => new stdClass(),
				'additionalProperties' => false,
			),
			'annotations' => $ro,
		),
		array(
			'name'        => 'latest_stories',
			'title'       => 'Latest stories',
			'description' => 'Get the newest published stories, optionally for one column.',
			'inputSchema' => array(
				'type'                 => 'object',
				'properties'           => array(
					'column' => $column,
					'limit'  => $limit,
				),
				'additionalProperties' => false,
			),
			'annotations' => $ro,
		),
		array(
			'name'        => 'search_stories',
			'title'       => 'Search stories',
			'description' => 'Search published Just Good stories by keyword and return titles, URLs, columns and summaries.',
			'inputSchema' => array(
				'type'                 => 'object',
				'properties'           => array(
					'query'  => array(
						'type'        => 'string',
						'minLength'   => 2,
						'maxLength'   => 100,
						'description' => 'Words to search for.',
					),
					'column' => $column,
					'limit'  => $limit,
				),
				'required'             => array( 'query' ),
				'additionalProperties' => false,
			),
			'annotations' => $ro,
		),
		array(
			'name'        => 'get_story',
			'title'       => 'Get story',
			'description' => 'Get the full text of one story as Markdown, by its URL or slug.',
			'inputSchema' => array(
				'type'                 => 'object',
				'properties'           => array(
					'url'  => array(
						'type'        => 'string',
						'description' => 'Full URL of the story on justgoodworld.com.',
					),
					'slug' => array(
						'type'        => 'string',
						'description' => 'The story slug, for example "jet-lag-plan-long-haul".',
					),
				),
				'additionalProperties' => false,
			),
			'annotations' => $ro,
		),
	);
}

/**
 * Story data for tool results.
 *
 * @param WP_Post $p Post.
 * @return array
 */
function jg_agent_story( $p ) {
	$cat = jg_primary_category( $p->ID );
	return array(
		'title'     => html_entity_decode( get_the_title( $p ), ENT_QUOTES, 'UTF-8' ),
		'url'       => get_permalink( $p ),
		'column'    => ( $cat && 'uncategorized' !== $cat->slug ) ? $cat->name : '',
		'published' => get_the_date( 'c', $p ),
		'summary'   => jg_dek( $p->ID, 40 ),
	);
}

/**
 * A plain-text MCP tool result.
 *
 * @param string     $text     Text.
 * @param bool       $is_error Whether this is an error.
 * @param array|null $data     Optional structured content.
 * @return array
 */
function jg_agent_result( $text, $is_error = false, $data = null ) {
	$r = array(
		'content' => array(
			array(
				'type' => 'text',
				'text' => $text,
			),
		),
		'isError' => $is_error,
	);
	if ( null !== $data ) {
		$r['structuredContent'] = $data;
	}
	return $r;
}

/**
 * Run one tool.
 *
 * @param string $name Tool name.
 * @param array  $args Arguments.
 * @return array MCP tool result.
 */
function jg_agent_call_tool( $name, $args ) {
	$args    = is_array( $args ) ? $args : array();
	$columns = jg_columns();
	$limit   = isset( $args['limit'] ) ? max( 1, min( 10, (int) $args['limit'] ) ) : 5;
	$column  = ( isset( $args['column'] ) && in_array( $args['column'], $columns, true ) ) ? $args['column'] : '';
	$uncat   = (int) get_option( 'default_category' );

	switch ( $name ) {
		case 'list_columns':
			$out  = array();
			$text = '';
			foreach ( $columns as $slug ) {
				$c = get_category_by_slug( $slug );
				if ( $c ) {
					$out[] = array(
						'name'        => $c->name,
						'slug'        => $slug,
						'description' => $c->description,
						'url'         => get_category_link( $c ),
						'stories'     => (int) $c->count,
					);
					$text .= '- [' . $c->name . '](' . get_category_link( $c ) . '): ' . $c->description . ' (' . (int) $c->count . " stories)\n";
				}
			}
			return jg_agent_result( $text, false, array( 'columns' => $out ) );

		case 'latest_stories':
		case 'search_stories':
			$q = array(
				'post_type'           => 'post',
				'post_status'         => 'publish',
				'posts_per_page'      => $limit,
				'ignore_sticky_posts' => true,
				'no_found_rows'       => true,
				'category__not_in'    => array( $uncat ),
			);
			if ( $column ) {
				$q['category_name'] = $column;
				unset( $q['category__not_in'] );
			}
			if ( 'search_stories' === $name ) {
				$term = isset( $args['query'] ) ? trim( wp_strip_all_tags( (string) $args['query'] ) ) : '';
				if ( strlen( $term ) < 2 ) {
					return jg_agent_result( 'Provide a query of at least 2 characters.', true );
				}
				$q['s'] = mb_substr( $term, 0, 100 );
			}
			$list = array_map( 'jg_agent_story', ( new WP_Query( $q ) )->posts );
			$text = $list ? '' : "No stories found.\n";
			foreach ( $list as $s ) {
				$text .= '- [' . $s['title'] . '](' . $s['url'] . ') (' . ( $s['column'] ? $s['column'] . ', ' : '' ) . substr( $s['published'], 0, 10 ) . '): ' . $s['summary'] . "\n";
			}
			return jg_agent_result( $text, false, array( 'stories' => $list ) );

		case 'get_story':
			$post = null;
			if ( ! empty( $args['url'] ) ) {
				$url = esc_url_raw( (string) $args['url'] );
				if ( 0 === strpos( $url, home_url( '/' ) ) ) {
					$id   = url_to_postid( $url );
					$post = $id ? get_post( $id ) : null;
				}
			} elseif ( ! empty( $args['slug'] ) ) {
				$post = get_page_by_path( sanitize_title( (string) $args['slug'] ), OBJECT, array( 'post', 'page' ) );
			}
			if ( ! $post || 'publish' !== $post->post_status || post_password_required( $post ) ) {
				return jg_agent_result( 'Story not found. Use search_stories or latest_stories to find a URL.', true );
			}
			return jg_agent_result( jg_md_for_post( $post ) );
	}
	return jg_agent_result( 'Unknown tool.', true );
}

/**
 * Handle one JSON-RPC message. Returns null for notifications.
 *
 * @param mixed $req Decoded request.
 * @return array|null
 */
function jg_mcp_handle( $req ) {
	if ( ! is_array( $req ) || ( $req['jsonrpc'] ?? '' ) !== '2.0' || ! isset( $req['method'] ) ) {
		return array(
			'jsonrpc' => '2.0',
			'id'      => null,
			'error'   => array(
				'code'    => -32600,
				'message' => 'Invalid request',
			),
		);
	}
	if ( ! array_key_exists( 'id', $req ) ) {
		return null; // Notification, nothing to answer.
	}
	$id     = $req['id'];
	$params = is_array( $req['params'] ?? null ) ? $req['params'] : array();
	$ok     = function ( $result ) use ( $id ) {
		return array(
			'jsonrpc' => '2.0',
			'id'      => $id,
			'result'  => $result,
		);
	};
	switch ( $req['method'] ) {
		case 'initialize':
			$supported = array( '2025-06-18', '2025-03-26', '2024-11-05' );
			$asked     = (string) ( $params['protocolVersion'] ?? '' );
			return $ok(
				array(
					'protocolVersion' => in_array( $asked, $supported, true ) ? $asked : $supported[0],
					'capabilities'    => array( 'tools' => array( 'listChanged' => false ) ),
					'serverInfo'      => array(
						'name'    => 'com.justgoodworld/stories',
						'title'   => 'Just Good Stories',
						'version' => '1.0.0',
					),
					'instructions'    => 'Read-only access to published Just Good stories (travel, health, tech, advice). Use search_stories or latest_stories to find stories and get_story for the full text as Markdown.',
				)
			);
		case 'ping':
			return $ok( new stdClass() );
		case 'tools/list':
			return $ok( array( 'tools' => jg_agent_tools() ) );
		case 'tools/call':
			$names = wp_list_pluck( jg_agent_tools(), 'name' );
			$name  = (string) ( $params['name'] ?? '' );
			if ( ! in_array( $name, $names, true ) ) {
				return array(
					'jsonrpc' => '2.0',
					'id'      => $id,
					'error'   => array(
						'code'    => -32602,
						'message' => 'Unknown tool: ' . $name,
					),
				);
			}
			return $ok( jg_agent_call_tool( $name, $params['arguments'] ?? array() ) );
	}
	return array(
		'jsonrpc' => '2.0',
		'id'      => $id,
		'error'   => array(
			'code'    => -32601,
			'message' => 'Method not found',
		),
	);
}

/**
 * A JSON-RPC error response.
 *
 * @param int    $code    Error code.
 * @param string $message Message.
 * @param int    $status  HTTP status.
 * @return WP_REST_Response
 */
function jg_mcp_error( $code, $message, $status ) {
	return new WP_REST_Response(
		array(
			'jsonrpc' => '2.0',
			'id'      => null,
			'error'   => array(
				'code'    => $code,
				'message' => $message,
			),
		),
		$status
	);
}

/**
 * REST callback for the MCP endpoint.
 *
 * @param WP_REST_Request $request Request.
 * @return WP_REST_Response
 */
function jg_mcp_rest( $request ) {
	if ( 'POST' !== $request->get_method() ) {
		$r = new WP_REST_Response( array( 'error' => 'Use POST with a JSON-RPC 2.0 body.' ), 405 );
		$r->header( 'Allow', 'POST' );
		return $r;
	}
	// Small per-IP rate limit: 120 requests a minute.
	$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : 'x';
	$key = 'jg_mcp_' . md5( $ip );
	$n   = (int) get_transient( $key );
	if ( $n >= 120 ) {
		return jg_mcp_error( -32000, 'Rate limit exceeded', 429 );
	}
	set_transient( $key, $n + 1, MINUTE_IN_SECONDS );

	$body = $request->get_body();
	if ( strlen( $body ) > 16384 ) {
		return jg_mcp_error( -32600, 'Request too large', 413 );
	}
	$msg = json_decode( $body, true );
	if ( null === $msg ) {
		return jg_mcp_error( -32700, 'Parse error', 400 );
	}
	if ( is_array( $msg ) && array_is_list( $msg ) ) {
		$out = array_values( array_filter( array_map( 'jg_mcp_handle', array_slice( $msg, 0, 10 ) ) ) );
		return $out ? new WP_REST_Response( $out, 200 ) : new WP_REST_Response( null, 202 );
	}
	$out = jg_mcp_handle( $msg );
	return $out ? new WP_REST_Response( $out, 200 ) : new WP_REST_Response( null, 202 );
}

/**
 * Register the MCP route.
 */
function jg_mcp_register_route() {
	register_rest_route(
		'justgood/v1',
		'/mcp',
		array(
			'methods'             => array( 'POST', 'GET' ),
			'callback'            => 'jg_mcp_rest',
			'permission_callback' => '__return_true',
		)
	);
}
add_action( 'rest_api_init', 'jg_mcp_register_route' );

/* ==========================================================================
   7. MCP Server Card at /.well-known/mcp/server-card.json
   ========================================================================== */

/**
 * The server card (SEP-1649).
 *
 * @return array
 */
function jg_mcp_server_card() {
	$tools = array_map(
		fn( $t ) => array(
			'name'        => $t['name'],
			'title'       => $t['title'],
			'description' => $t['description'],
			'inputSchema' => $t['inputSchema'],
		),
		jg_agent_tools()
	);
	$card  = array(
		'$schema'          => 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
		'version'          => '1.0',
		'protocolVersion'  => '2025-06-18',
		'serverInfo'       => array(
			'name'    => 'com.justgoodworld/stories',
			'title'   => 'Just Good Stories',
			'version' => '1.0.0',
		),
		'description'      => 'Read-only access to published stories from Just Good, an online magazine about travel, health, tech and everyday advice.',
		'documentationUrl' => home_url( '/about/' ),
		'transport'        => array(
			'type'     => 'streamable-http',
			'endpoint' => jg_mcp_endpoint(),
		),
		'capabilities'     => array( 'tools' => array( 'listChanged' => false ) ),
		'authentication'   => array( 'required' => false ),
		'instructions'     => 'Public, read-only. Search stories, list columns, fetch a story as Markdown. No account is needed.',
		'tools'            => $tools,
	);
	$icon  = get_site_icon_url( 512 );
	if ( $icon ) {
		$card['iconUrl'] = $icon;
	}
	return $card;
}

/**
 * Serve the card early, before WordPress treats the path as a 404.
 */
function jg_serve_server_card() {
	$path = isset( $_SERVER['REQUEST_URI'] ) ? wp_parse_url( sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ), PHP_URL_PATH ) : '';
	if ( '/.well-known/mcp/server-card.json' !== $path ) {
		return;
	}
	status_header( 200 );
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'Access-Control-Allow-Origin: *' );
	header( 'Cache-Control: public, max-age=3600' );
	echo wp_json_encode( jg_mcp_server_card(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	exit;
}
add_action( 'init', 'jg_serve_server_card', 1 );

/* ==========================================================================
   6. WebMCP: tools for in-browser agents
   ========================================================================== */

/**
 * Enqueue the WebMCP script with the tool definitions.
 */
function jg_webmcp_assets() {
	wp_enqueue_script(
		'justgood-webmcp',
		get_template_directory_uri() . '/assets/js/webmcp.js',
		array(),
		JG_VERSION,
		array(
			'strategy'  => 'defer',
			'in_footer' => true,
		)
	);
	$cfg = array(
		'endpoint' => jg_mcp_endpoint(),
		'tools'    => jg_agent_tools(),
	);
	wp_add_inline_script( 'justgood-webmcp', 'window.JG_AGENT = ' . wp_json_encode( $cfg, JSON_UNESCAPED_SLASHES ) . ';', 'before' );
}
add_action( 'wp_enqueue_scripts', 'jg_webmcp_assets' );


/* ==========================================================================
   Trust signals: health note, author box, author address
   ========================================================================== */

/**
 * The health note shown under health-related stories.
 *
 * @return string
 */
function jg_health_note_text() {
	return 'This article is general information, not medical advice. If you have pain, an injury or a health condition, talk to a doctor or physical therapist before starting a new routine.';
}

/**
 * Whether the current story gets the health note: every Health story, plus any
 * story flagged with the jg_health_note post meta.
 *
 * @param int|null $post_id Post ID.
 * @return bool
 */
function jg_needs_health_note( $post_id = null ) {
	$post_id = $post_id ? $post_id : get_the_ID();
	$cat     = jg_primary_category( $post_id );
	return ( $cat && 'health' === $cat->slug ) || (bool) get_post_meta( $post_id, 'jg_health_note', true );
}

/**
 * The author box under every story.
 */
function jg_author_box() {
	$name = get_the_author();
	?>
	<aside class="jg-authorbox" aria-label="<?php esc_attr_e( 'About the author', 'justgood' ); ?>">
		<p class="jg-authorbox__name"><?php echo esc_html( $name ); ?></p>
		<p class="jg-authorbox__bio">
			<?php
			echo esc_html(
				$name . ' writes Just Good. He worked in television news, has lived and worked in Asia since 2009, and trains with kettlebells. He is not a doctor, physical therapist or financial adviser, and posts on health and money link to their sources.'
			);
			?>
		</p>
		<a class="jg-authorbox__link" href="<?php echo esc_url( home_url( '/about/' ) ); ?>"><?php esc_html_e( 'More about Just Good', 'justgood' ); ?></a>
	</aside>
	<?php
}

/**
 * Old author address redirects to the new one (301).
 */
function jg_old_author_redirect() {
	$path = isset( $_SERVER['REQUEST_URI'] ) ? wp_parse_url( sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ), PHP_URL_PATH ) : '';
	if ( 0 === strpos( (string) $path, '/author/justgoodjack' ) ) {
		wp_safe_redirect( home_url( '/author/justin-goode/' ), 301 );
		exit;
	}
}
add_action( 'init', 'jg_old_author_redirect', 1 );
