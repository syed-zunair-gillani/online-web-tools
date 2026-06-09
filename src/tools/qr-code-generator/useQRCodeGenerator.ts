import type { Ref } from 'vue';
import { ref, watch, shallowRef, toRaw } from 'vue';
import type { Options, DotType, CornerSquareType, CornerDotType, Gradient, ErrorCorrectionLevel, FileExtension } from 'qr-code-styling';

export type QRContentType = 'text' | 'url' | 'email' | 'sms' | 'phone' | 'whatsapp' | 'geo' | 'vcard' | 'wifi';

export interface QRContentConfig {
  type: QRContentType
  text: string
  emailTo: string
  emailSubject: string
  emailBody: string
  smsPhone: string
  smsBody: string
  phone: string
  waPhone: string
  waMessage: string
  geoLat: number
  geoLng: number
  vcardName: string
  vcardPhone: string
  vcardEmail: string
  vcardOrg: string
  vcardTitle: string
  vcardUrl: string
  vcardAddr: string
  wifiSsid: string
  wifiPassword: string
  wifiEncryption: 'nopass' | 'WEP' | 'WPA' | 'WPA2-EAP'
  wifiHidden: boolean
}

export function buildQRData(config: QRContentConfig): string {
  switch (config.type) {
    case 'text':
    case 'url':
      return config.text || 'it-tools.tech';

    case 'email': {
      let s = `mailto:${config.emailTo}`;
      const params: string[] = [];
      if (config.emailSubject) params.push(`subject=${encodeURIComponent(config.emailSubject)}`);
      if (config.emailBody) params.push(`body=${encodeURIComponent(config.emailBody)}`);
      if (params.length) s += `?${params.join('&')}`;
      return s;
    }

    case 'sms': {
      let s = `smsto:${config.smsPhone}`;
      if (config.smsBody) s += `:${config.smsBody}`;
      return s;
    }

    case 'phone':
      return `tel:${config.phone}`;

    case 'whatsapp': {
      const num = config.waPhone.replace(/[^0-9]/g, '');
      const msg = config.waMessage ? `?text=${encodeURIComponent(config.waMessage)}` : '';
      return `https://wa.me/${num}${msg}`;
    }

    case 'geo':
      return `geo:${config.geoLat},${config.geoLng}`;

    case 'vcard': {
      const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0'];
      if (config.vcardName) lines.push(`FN:${config.vcardName}`);
      if (config.vcardPhone) lines.push(`TEL:${config.vcardPhone}`);
      if (config.vcardEmail) lines.push(`EMAIL:${config.vcardEmail}`);
      if (config.vcardOrg) lines.push(`ORG:${config.vcardOrg}`);
      if (config.vcardTitle) lines.push(`TITLE:${config.vcardTitle}`);
      if (config.vcardUrl) lines.push(`URL:${config.vcardUrl}`);
      if (config.vcardAddr) lines.push(`ADR:;;${config.vcardAddr}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }

    case 'wifi': {
      const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
      if (config.wifiEncryption === 'nopass') {
        return `WIFI:S:${esc(config.wifiSsid)};;`;
      }
      return `WIFI:S:${esc(config.wifiSsid)};T:${config.wifiEncryption};P:${esc(config.wifiPassword)};${config.wifiHidden ? 'H:true' : ''};`;
    }

    default:
      return config.text || 'it-tools.tech';
  }
}

export function useQRCodeGenerator(options: Ref<Options>) {
  const qrCodeInstance = shallowRef<any>(null);
  const qrImageData = ref('');

  let importPromise: Promise<any> | null = null;
  let containerEl: HTMLDivElement | null = null;

  async function getQRCodeStyling() {
    if (!importPromise) {
      importPromise = import('qr-code-styling');
    }
    const mod = await importPromise;
    return mod.default;
  }

  function initContainer() {
    if (!containerEl) {
      containerEl = document.createElement('div');
      containerEl.style.position = 'absolute';
      containerEl.style.left = '-9999px';
      containerEl.style.top = '-9999px';
      document.body.appendChild(containerEl);
    }
    return containerEl;
  }

  async function updateQR() {
    const QRCodeStylingClass = await getQRCodeStyling();
    const opts = toRaw(options.value);

    const data = opts.data;
    if (!data) {
      qrImageData.value = '';
      return;
    }

    if (!qrCodeInstance.value) {
      qrCodeInstance.value = new QRCodeStylingClass(opts);
      const container = initContainer();
      qrCodeInstance.value.append(container);
    } else {
      qrCodeInstance.value.update(opts);
    }

    try {
      const blob = await qrCodeInstance.value.getRawData('png');
      if (blob) {
        if (qrImageData.value) {
          URL.revokeObjectURL(qrImageData.value);
        }
        qrImageData.value = URL.createObjectURL(blob);
      }
    } catch {
    }
  }

  watch(
    options,
    () => { updateQR(); },
    { deep: true, immediate: true },
  );

  async function download(extension: FileExtension = 'png') {
    if (qrCodeInstance.value) {
      try {
        await qrCodeInstance.value.download({ extension, name: 'qr-code' });
      } catch {
      }
    }
  }

  return { qrImageData, download, updateQR, qrCodeInstance };
}
