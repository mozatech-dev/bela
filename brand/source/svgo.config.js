// Konfigurasi SVGO lokal untuk aset BELA (tidak menyentuh config proyek).
module.exports = {
  multipass: true,
  floatPrecision: 2,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          removeViewBox: false,
        },
      },
    },
  ],
};
