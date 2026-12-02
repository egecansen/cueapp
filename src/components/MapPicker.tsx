import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { Linking, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { useT } from '../i18n';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import { space, themeFor, type Theme } from '../theme/tokens';
import type { Accent } from '../types';
import { Txt } from './Txt';

export interface MapPickerHandle {
  /** Move the map (and the circle) to a new centre. */
  flyTo: (latitude: number, longitude: number) => void;
}

export interface MapPickerProps {
  ref?: Ref<MapPickerHandle>;
  latitude: number;
  longitude: number;
  /** Radius of the alert circle in metres. */
  radius: number;
  /** Start zoomed out to the whole world, for when no starting point is known yet. */
  wide?: boolean;
  /** Called when the user stops dragging the map. */
  onMove: (coords: { latitude: number; longitude: number }) => void;
}

/**
 * Map tiles. OpenStreetMap's public tile server is fine for light personal use
 * and needs no API key. Before publishing the app, switch to a tile provider
 * with terms for apps (see README).
 */
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist';

function page(latitude: number, longitude: number, radius: number, dark: boolean, wide: boolean, accent: Accent): string {
  const light = themeFor('light', accent).color;
  const night = themeFor('dark', accent).color;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${LEAFLET}/leaflet.css">
<style>
  html, body, #map { height: 100%; margin: 0; background: ${light.field}; }
  body.dark, body.dark #map { background: ${night.field}; }
  .leaflet-container { font: 11px system-ui, sans-serif; background: transparent; }
  body.dark .leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.88) saturate(0.35); }
  .leaflet-control-attribution { background: rgba(255, 255, 255, 0.72); }
  body.dark .leaflet-control-attribution { background: rgba(20, 22, 27, 0.72); color: ${night.textSoft}; }
  body.dark .leaflet-control-attribution a { color: ${night.textSoft}; }
</style>
</head>
<body class="${dark ? 'dark' : ''}">
<div id="map"></div>
<script src="${LEAFLET}/leaflet.js"></script>
<script>
(function () {
  function send(message) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  if (typeof L === 'undefined') { send({ type: 'error' }); return; }

  var strokes = { light: '${light.accent}', dark: '${night.accent}' };
  var map = L.map('map', { zoomControl: false }).setView([${latitude}, ${longitude}], ${wide ? 2 : 16});
  L.tileLayer('${TILE_URL}', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);

  var circle = L.circle(map.getCenter(), {
    radius: ${radius},
    color: ${dark ? 'strokes.dark' : 'strokes.light'},
    weight: 2,
    fillColor: '${light.accent}',
    fillOpacity: 0.18,
    interactive: false
  }).addTo(map);

  function fit() { map.fitBounds(circle.getBounds(), { padding: [32, 32], animate: false }); }
  ${wide ? '' : 'fit();'}

  map.on('move', function () { circle.setLatLng(map.getCenter()); });
  map.on('moveend', function () {
    // Zoomed out to countries, the centre is not a place anyone means to pick.
    if (map.getZoom() < 12) return;
    var c = map.getCenter();
    send({ type: 'move', latitude: c.lat, longitude: c.lng });
  });

  window.cue = {
    flyTo: function (lat, lng) { circle.setLatLng([lat, lng]); fit(); },
    setRadius: function (r) { circle.setRadius(r); if (map.getZoom() >= 12) fit(); },
    setDark: function (isDark) {
      document.body.className = isDark ? 'dark' : '';
      circle.setStyle({ color: isDark ? strokes.dark : strokes.light });
    }
  };
  send({ type: 'ready' });
})();
</script>
</body>
</html>`;
}

/**
 * A map with a fixed centre marker: drag the map under it to choose a spot.
 * Rendered with Leaflet in a WebView, which needs no API key on either platform.
 */
export function MapPicker({ ref, latitude, longitude, radius, wide = false, onMove }: MapPickerProps) {
  const { color, scheme, accent } = useTheme();
  const t = useT();
  const styles = useStyles(makeStyles);
  // The library types its props as `Props & P` with P defaulting to undefined, so P must be given.
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // The page is built once; later changes are pushed into it so the map never reloads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => page(latitude, longitude, radius, scheme === 'dark', wide, accent), []);
  // A request to move that arrives before the page has loaded is applied once it has.
  const pendingFly = useRef<{ latitude: number; longitude: number } | null>(null);

  const run = (script: string) => web.current?.injectJavaScript(`try { ${script} } catch (e) {} true;`);

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) => {
      if (ready) run(`window.cue.flyTo(${lat}, ${lng});`);
      else pendingFly.current = { latitude: lat, longitude: lng };
    },
  }));

  useEffect(() => {
    if (ready && pendingFly.current) {
      const { latitude: lat, longitude: lng } = pendingFly.current;
      pendingFly.current = null;
      run(`window.cue.flyTo(${lat}, ${lng});`);
    }
  }, [ready]);

  useEffect(() => {
    if (ready) run(`window.cue.setRadius(${radius});`);
  }, [radius, ready]);

  useEffect(() => {
    if (ready) run(`window.cue.setDark(${scheme === 'dark'});`);
  }, [scheme, ready]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type: string; latitude?: number; longitude?: number };
      if (message.type === 'ready') setReady(true);
      else if (message.type === 'error') setFailed(true);
      else if (message.type === 'move' && typeof message.latitude === 'number' && typeof message.longitude === 'number') {
        onMove({ latitude: message.latitude, longitude: message.longitude });
      }
    } catch {
      // Not one of ours.
    }
  };

  return (
    <View style={styles.frame}>
      <WebView<object>
        ref={web}
        source={{ html }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onError={() => setFailed(true)}
        // Links in the map credit open in the browser, not inside the map.
        onShouldStartLoadWithRequest={(request) => {
          if (/^https?:/i.test(request.url)) {
            Linking.openURL(request.url).catch(() => {});
            return false;
          }
          return true;
        }}
        applicationNameForUserAgent="CueApp/1.0"
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: color.field }}
        containerStyle={{ backgroundColor: color.field }}
      />
      {failed ? (
        <View style={styles.failed}>
          <Txt variant="secondary" color="textSoft" style={{ textAlign: 'center' }}>
            {t.place.mapOffline}
          </Txt>
        </View>
      ) : (
        <View pointerEvents="none" style={styles.centre}>
          <View style={styles.marker} />
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) => ({
  frame: { flex: 1, overflow: 'hidden' as const, backgroundColor: theme.color.field },
  centre: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  marker: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.color.accent,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  failed: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: space.xl,
    backgroundColor: theme.color.field,
  },
});
