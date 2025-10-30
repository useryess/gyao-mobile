import React, { useEffect, useState } from "react";
import { View, Text, Button, StyleSheet, Platform, Alert } from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import io from "socket.io-client";

// ⚠️ Mets TON IP locale + :3000 (celle qui marche déjà avec Ping/Ride)
const BACKEND_URL = "https://including-chemicals-handled-decorating.trycloudflare.com"; // <-- remplace si besoin
// Si tu utilises un émulateur Android : BACKEND_URL = "http://10.0.2.2:3000"

export default function App() {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState("");
  const [driver, setDriver] = useState(null);
  const [lastMsg, setLastMsg] = useState("");

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Localisation refusée", "Active la localisation pour utiliser l’app.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      setCoords(loc.coords);
    })();

    const socket = io(BACKEND_URL, { transports: ["websocket"] });
    socket.on("ride_update", (data) => {
      if (data.status) setStatus(data.status);
      if (data.driver) setDriver(data.driver);
      setLastMsg(`SOCKET: ${JSON.stringify(data)}`);
    });
    return () => socket.disconnect();
  }, []);

  async function pingBackend() {
    try {
      const res = await fetch(`${BACKEND_URL}/health`);
      const json = await res.json();
      setLastMsg(`PING: ${JSON.stringify(json)}`);
    } catch (e) {
      setLastMsg(`PING ERROR: ${e?.message || e}`);
    }
  }

  async function requestRide() {
    if (!coords) { Alert.alert("Attends la localisation…"); return; }
    try {
      const res = await fetch(`${BACKEND_URL}/rides/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude })
      });
      const json = await res.json();
      setStatus("pending");
      setDriver(null);
      setLastMsg(`RIDE: ${JSON.stringify(json)}`);
    } catch (e) {
      setLastMsg(`RIDE ERROR: ${e?.message || e}`);
    }
  }

  async function assignDriver() {
    try {
      const res = await fetch(`${BACKEND_URL}/rides/assign`, { method: "POST" });
      const json = await res.json();
      setLastMsg(`ASSIGN: ${JSON.stringify(json)}`);
      // status/driver se mettront aussi à jour via le socket
    } catch (e) {
      setLastMsg(`ASSIGN ERROR: ${e?.message || e}`);
    }
  }

  return (
    <View style={styles.container}>
      {coords ? (
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: coords.latitude,
            longitude: coords.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01
          }}
        >
          <Marker coordinate={coords} title="Vous" />
        </MapView>
      ) : (
        <View style={styles.center}><Text>Localisation…</Text></View>
      )}

      <View style={styles.panel}>
        <Text style={styles.h1}>G-YAO</Text>
        <Text style={styles.small}>Backend: {BACKEND_URL}</Text>
        <View style={styles.row}><Button title="Ping backend" onPress={pingBackend} /></View>
        <View style={styles.row}><Button title="Demander une course" onPress={requestRide} /></View>
        <View style={styles.row}><Button title="Assigner un chauffeur (simulateur)" onPress={assignDriver} /></View>
        {!!status && <Text style={styles.status}>Statut : {status}</Text>}
        {!!driver && <Text style={styles.status}>Chauffeur : {driver.name} (ETA {driver.etaMin} min)</Text>}
        {!!lastMsg && <Text style={styles.log}>{lastMsg}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1 },
  map:{ flex:1 },
  center:{ flex:1, alignItems:"center", justifyContent:"center" },
  panel:{
    position:"absolute", left:0, right:0, bottom:0,
    backgroundColor:"rgba(255,255,255,0.95)", padding:12
  },
  h1:{ fontSize:18, fontWeight:"700" },
  small:{ fontSize:12, opacity:0.7, marginBottom:6 },
  row:{ marginTop:6 },
  status:{ marginTop:8, fontWeight:"600" },
  log:{ marginTop:6, fontFamily:Platform.select({ web:"monospace", default:"System" }) }
});
