import { Text } from 'react-native';
import Svg, { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';

import { warna } from '@/constants/warna';

// data = skor urut dari pertemuan lama ke baru
export default function GrafikSkor({ data, lebar }: { data: number[]; lebar: number }) {
  const tinggi = 150;
  const pad = 28;
  if (data.length === 0) return <Text style={{ color: warna.teksRedup }}>Belum ada data skor.</Text>;

  const langkah = data.length > 1 ? (lebar - pad * 2) / (data.length - 1) : 0;
  const titik = data.map((v, i) => ({
    x: data.length > 1 ? pad + i * langkah : lebar / 2,
    y: pad + (tinggi - pad * 2) * (1 - v / 100),
    v,
  }));

  return (
    <Svg width={lebar} height={tinggi}>
      <Polyline
        points={titik.map((t) => `${t.x},${t.y}`).join(' ')}
        fill="none" stroke={warna.sekunder} strokeWidth={2}
      />
      {titik.map((t, i) => (
        <G key={i}>
          <Circle cx={t.x} cy={t.y} r={4} fill={warna.utama} />
          <SvgText x={t.x} y={t.y - 10} fontSize={12} fill={warna.teks} textAnchor="middle">
            {t.v}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}
