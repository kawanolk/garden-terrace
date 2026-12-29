import { ShaderChunk } from 'three';

// 影の縁のぼかし。元の作りは画素ごとに向きを変えて5回読むので、近くで見ると細かい縞の粒が出る。
// 日差しの影は、となり合う5×5の点をなめらかな重みで混ぜる9回の読み取りに、館内の灯りの影は、向きを変えない12回の読み取りに替える
let c = ShaderChunk.shadowmap_pars_fragment;
const cut = (a, b, to) => { const i = c.indexOf(a), j = c.indexOf(b, i); if (i < 0 || j < 0) { console.warn('softshadow: three.jsの影の作りが変わっています'); return; } c = c.slice(0, i) + to + c.slice(j + b.length); };
cut('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', ') * 0.2;', `vec2 inv = 1.0 / shadowMapSize, uv = shadowCoord.xy * shadowMapSize, base = floor( uv + 0.5 ), st = uv + 0.5 - base; base = ( base - 0.5 ) * inv;
				vec3 w0 = vec3( 4.0 - 3.0 * st.x, 7.0, 1.0 + 3.0 * st.x ), w1 = vec3( 4.0 - 3.0 * st.y, 7.0, 1.0 + 3.0 * st.y );
				vec3 u = ( vec3( 3.0 - 2.0 * st.x, 3.0 + st.x, st.x ) / w0 + vec3( - 2.0, 0.0, 2.0 ) ) * inv.x, v = ( vec3( 3.0 - 2.0 * st.y, 3.0 + st.y, st.y ) / w1 + vec3( - 2.0, 0.0, 2.0 ) ) * inv.y;
				#define TAP( X, Y ) texture( shadowMap, vec3( base + vec2( u.X, v.Y ), shadowCoord.z ) )
				shadow = ( w1.x * ( w0.x * TAP( x, x ) + w0.y * TAP( y, x ) + w0.z * TAP( z, x ) ) + w1.y * ( w0.x * TAP( x, y ) + w0.y * TAP( y, y ) + w0.z * TAP( z, y ) ) + w1.z * ( w0.x * TAP( x, z ) + w0.y * TAP( y, z ) + w0.z * TAP( z, z ) ) ) / 144.0;`);
cut('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', 'shadow *= 0.2;', `shadow = 0.0;
			for ( int i = 0; i < 12; i ++ ) {
				vec2 offset = vogelDiskSample( i, 12, 0.0 ); vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize, absDirection = abs( direction );
				shadow += texture( shadowMap, vec4( direction, depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z ) ) );
			}
			shadow /= 12.0;`);
ShaderChunk.shadowmap_pars_fragment = c;
