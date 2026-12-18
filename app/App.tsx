import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Button, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ProductRepositoryImpl } from './src/data/repositories/ProductRepositoryImpl';
import { GetProductByBarcode } from './src/domain/usecases/GetProductByBarcode';

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState('');
  const [productName, setProductName] = useState('');
  const [loading, setLoading] = useState(false);

  async function lookupBarcode(code: string) {
    setLoading(true);
    try {
      const repository = new ProductRepositoryImpl();
      const getProduct = new GetProductByBarcode(repository);
      const product = await getProduct.execute(code);
      if (product) {
        setProductName(product.name);
      } else {
        setProductName('Product not found in database yet');
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'API_UNREACHABLE') {
        setProductName('Cannot reach API — check server + Wi-Fi');
      } else {
        setProductName('Could not look up product');
      }
    } finally {
      setLoading(false);
    }
  }
  if (!permission) {
    return (
      <View style={styles.container}>
        <Text>Asking for camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text>ScanTrue needs camera access to scan barcodes.</Text>
        <Button title="Allow camera" onPress={requestPermission} />
      </View>
    );
  }

  if (scanning) {
    return (
      <CameraView
        style={styles.camera}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'],
        }}
        onBarcodeScanned={({ data }: { data: string }) => {
          setScanned(data);
          setScanning(false);
          lookupBarcode(data);
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Text>ScanTrue</Text>
      <Text>Scan a barcode to compare reviews</Text>
      {scanned ? <Text>Scanned: {scanned}</Text> : null}
      {loading ? <Text>Looking up product...</Text> : null}
      {productName ? <Text>{productName}</Text> : null}
      <Button title="Scan a product" onPress={() => setScanning(true)} />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: {
    flex: 1,
  },
});