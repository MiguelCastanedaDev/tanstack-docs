# Clip Checkout

Habilita Meses sin Intereses (MSI) en el SDK Checkout Transparente para ofrecer pagos diferidos a tus usuarios con tarjeta de crédito.

:::warning
Los pagos a Meses sin Intereses solo se pueden aplicar en transacciones mayores a $300 MXN.
El valor de paymentAmount en el objeto Card debe coincidir con el valor de amount en tu request a la API Payments.
El valor devuelto por una Promise solo puede ser utilizado dentro del contexto de esa misma Promise.
MSI solo aplica para tarjetas de crédito al consumo. Las tarjetas de débito no son elegibles.
:::

Ofrece pagos a Meses sin Intereses (MSI) directamente desde tu integración con el SDK Checkout Transparente. Con MSI, tus clientes pagan en cuotas diferidas con su tarjeta de crédito al consumo, mientras tú recibes el monto completo como un cargo único (menos comisiones).

---

## Comisiones MSI

Aceptar pagos a MSI conlleva un costo adicional sobre la tarifa estándar de transacción. A estas comisiones se suma la tarifa base del **3.6% + IVA** por cada transacción.

Comisiones vigentes a partir del **1 de mayo de 2024**:

| Mensualidades | Comisión Clip | Sobre tasa bancaria | Total (IVA incluido) |
|:---:|:---:|:---:|:---:|
| 3  | 3.6% + IVA | 4.57%  | 9.5%  |
| 6  | 3.6% + IVA | 7.57%  | 13.0% |
| 9  | 3.6% + IVA | 11.07% | 17.0% |
| 12 | 3.6% + IVA | 12.77% | 19.0% |
| 18 | 3.6% + IVA | 19.27% | 26.5% |
| 24 | 3.6% + IVA | 27.17% | 35.7% |


## Bancos participantes

Los principales bancos emisores de tarjetas de crédito en México soportan MSI a través de Clip:

| Entidad financiera | 3 MSI | 6 MSI | 9 MSI | 12 MSI | 18 MSI | 24 MSI |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|
| AMEX | Sí | Sí | Sí | Sí | Sí | Sí |
| BBVA | Sí | Sí | Sí | Sí | Sí | Sí |
| Banorte / BanBajío | Sí | Sí | Sí | Sí | Sí | Sí |
| Santander | Sí | Sí | Sí | Sí | Sí | Sí |
| Citibanamex | Sí | Sí | Sí | Sí | Sí | Sí |
| HSBC | Sí | Sí | Sí | Sí | Sí | Sí |
| Inbursa | Sí | Sí | Sí | Sí | Sí | Sí |
| ScotiaBank | Sí | Sí | Sí | Sí | Sí | Sí |
| Banjercito | Sí | Sí | Sí | Sí | Sí | Sí |
| Banco Falabella | Sí | Sí | Sí | Sí | Sí | Sí |
| Liverpool Visa | Sí | Sí | Sí | Sí | Sí | Sí |
| Afirme | Sí | Sí | Sí | Sí | Sí | Sí |
| Banco Azteca | Sí | Sí | Sí | Sí | Sí | Sí |
| BanRegio | Sí | Sí | Sí | Sí | Sí | Sí |
| Invex | Sí | Sí | Sí | Sí | Sí | Sí |
| Konfío | Sí | Sí | Sí | Sí | Sí | Sí |
| RappiCard | Sí | Sí | Sí | Sí | Sí | Sí |
| PlataCard | Sí | Sí | Sí | Sí | Sí | Sí |
| Banca Mifel | Sí | Sí | Sí | Sí | Sí | Sí |
| Nu Bank | Sí | Sí | Sí | Sí | — | — |


:::info
**Nota:** Nu Bank actualmente soporta MSI hasta 12 meses.
:::

---

## Paso 1 — Habilita MSI desde el Dashboard

Antes de integrar MSI en tu código, activa la funcionalidad desde tu cuenta Clip:

1. Ingresa a tu Dashboard con tu cuenta Clip.
2. En el menú izquierdo, selecciona Preferencias de pago.
3. Dentro de Preferencias de pago, ubica la sección Financiamiento y habilita la opción de MSI.
4. Haz clic en Editar para configurar el monto mínimo para aceptar MSI (el mínimo por defecto es $300.00 MXN) y el número máximo de mensualidades que deseas aceptar.
5. Haz clic en Guardar cambios.

:::warning
**Importante:** Los pagos a Meses sin Intereses solo aplican en transacciones mayores a $300 MXN.
:::

---

## Paso 2 — Configura el objeto Card con MSI

Una vez habilitados los MSI desde tu cuenta Clip, habilita la opción directamente en el objeto `Card` del SDK. Crea el objeto `Card` asignando la propiedad `paymentAmount` y el objeto `terms` con `enabled: true`.

```html
<!-- Formulario de pago con MSI habilitado -->
<form id="payment-form">
  <div id="checkout"></div>
  <button type="submit">Pagar $1,500.00 MXN</button>
</form>

<script src="https://sdk.clip.mx/js/clip-sdk.js"></script>
<script>
  const API_KEY = "YOUR_TOKEN_HERE";

  // Inicializa el SDK
  const clip = new ClipSDK(API_KEY);

  // Crea el objeto Card con MSI habilitado
  const card = clip.element.create("Card", {
    paymentAmount: 1500.00,
    terms: {
      enabled: true,
    },
  });

  // Monta el formulario
  card.mount("checkout");

  // Maneja el envío del formulario
  document.getElementById("payment-form")
    .addEventListener("submit", async (e) => {
      e.preventDefault();

      try {
        // 1. Tokeniza la tarjeta
        const tokenResult = await card.cardToken();

        // 2. Obtén el installment seleccionado
        const installments = await card.installments();

        // 3. Envía al backend para procesar el pago
        const response = await fetch("/api/process-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: tokenResult.token,
            amount: 1500.00,
            installments: installments,
          }),
        });

        const result = await response.json();
        console.log("Resultado:", result);
      } catch (error) {
        console.error("Error:", error);
      }
    });
</script>
```