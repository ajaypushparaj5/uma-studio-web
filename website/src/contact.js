// ============================================================
// Uma Studio Munnar — Contact & Social Links
// Update these values with your actual information
// ============================================================

export const contact = {
  // WhatsApp (used for the floating WhatsApp button and chat links)
  whatsapp: {
    number: "919876543210", // Without + prefix, country code + number
    defaultMessage: "Hi! I'm interested in a photoshoot in Munnar.",
    get link() {
      return `https://wa.me/${this.number}?text=${encodeURIComponent(this.defaultMessage)}`;
    },
  },

  // Phone
  phone: {
    display: "+91 8086829541",
    raw: "+918086829541",
    get link() {
      return `tel:${this.raw}`;
    },
  },

  // Email
  email: {
    address: "umastudiomunnar@gmail.com",
    get link() {
      return `mailto:${this.address}`;
    },
  },

  // Studio Address
  address: {
    full: "Uma Studio Munnar, Munnar, Idukki, Kerala 685612, India",
    short: "Munnar, Kerala",
    googleMapsUrl: "https://maps.app.goo.gl/CAVR3eSRJshEqNe4A",
  },

  // Social Media Links
  social: {
    instagram: "https://instagram.com/umastudiomunnar",
    youtube: "https://youtube.com/@umastudiomunnar",
    facebook: "https://facebook.com/umastudiomunnar",
  },

  // Business Hours
  hours: {
    display: "Mon–Sun: 6:00 AM – 7:00 PM",
    note: "Available for sunrise & sunset shoots",
  },
};

// Helper: generate a WhatsApp link with a custom message
export function whatsappLink(message) {
  return `https://wa.me/${contact.whatsapp.number}?text=${encodeURIComponent(message)}`;
}

// Helper: generate a WhatsApp link for a specific client (used in dashboard)
export function clientWhatsappLink(clientNumber, message = "") {
  const number = clientNumber.replace(/[^0-9]/g, "");
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
