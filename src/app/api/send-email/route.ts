import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

async function generateTesseraPDF(nome: string, tessera_numero: string, qrCodeBase64: string, codice_fiscale: string) {
    const pdfDoc = await PDFDocument.create();
    // Orizzontale standard proporzionato (540x340)
    const page = pdfDoc.addPage([540, 340]);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // Sfondo Midnight Navy (#082e3d)
    page.drawRectangle({
        x: 0,
        y: 0,
        width: 540,
        height: 340,
        color: rgb(8 / 255, 46 / 255, 61 / 255),
    });

    // Banda Celeste / Ocean Cyan in basso (#5bbfe0)
    page.drawRectangle({
        x: 0,
        y: 0,
        width: 540,
        height: 12,
        color: rgb(91 / 255, 191 / 255, 224 / 255),
    });

    // Intestazione Scuola
    page.drawText('BIG DANCE SCHOOL', {
        x: 30,
        y: 290,
        size: 24,
        font: fontBold,
        color: rgb(1, 1, 1),
    });

    page.drawText('TESSERA DIGITALE DEL SOCIO', {
        x: 30,
        y: 270,
        size: 11,
        font: fontBold,
        color: rgb(91 / 255, 191 / 255, 224 / 255),
    });

    page.drawText('ASD Big Dance School - Cecina (LI)', {
        x: 30,
        y: 254,
        size: 9,
        font: fontRegular,
        color: rgb(168 / 255, 225 / 255, 245 / 255),
    });

    // Dati Allievo (A Sinistra)
    page.drawText('ALLIEVO', {
        x: 30,
        y: 195,
        size: 9.5,
        font: fontRegular,
        color: rgb(168 / 255, 225 / 255, 245 / 255),
    });

    let nomeStr = nome.toUpperCase();
    if (fontBold.widthOfTextAtSize(nomeStr, 20) > 260) {
        nomeStr = nomeStr.substring(0, 18) + '...';
    }
    page.drawText(nomeStr, {
        x: 30,
        y: 170,
        size: 20,
        font: fontBold,
        color: rgb(1, 1, 1),
    });

    page.drawText('CODICE FISCALE', {
        x: 30,
        y: 130,
        size: 9.5,
        font: fontRegular,
        color: rgb(168 / 255, 225 / 255, 245 / 255),
    });

    page.drawText(codice_fiscale.toUpperCase() || 'N/D', {
        x: 30,
        y: 110,
        size: 13,
        font: fontBold,
        color: rgb(1, 1, 1),
    });

    page.drawText('TESSERA N°', {
        x: 30,
        y: 70,
        size: 9.5,
        font: fontRegular,
        color: rgb(168 / 255, 225 / 255, 245 / 255),
    });

    page.drawText(tessera_numero, {
        x: 30,
        y: 48,
        size: 16,
        font: fontBold,
        color: rgb(240 / 255, 192 / 255, 64 / 255), // Warm Gold
    });

    // QR CODE (A Destra)
    const qrSize = 180;
    const rightMargin = 35;
    const qrX = 540 - qrSize - rightMargin;
    const qrY = (340 - qrSize) / 2;

    // Sfondo Bianco per QR Code
    page.drawRectangle({
        x: qrX - 10,
        y: qrY - 10,
        width: qrSize + 20,
        height: qrSize + 20,
        color: rgb(1, 1, 1),
    });

    const qrImage = await pdfDoc.embedPng(Buffer.from(qrCodeBase64, 'base64'));
    page.drawImage(qrImage, {
        x: qrX,
        y: qrY,
        width: qrSize,
        height: qrSize,
    });

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes).toString('base64');
}

export async function POST(req: Request) {
    try {
        const { email, tessera_numero, nome, scanUrl, anagrafica, residenza, contatti, totale_prezzo } = await req.json();

        if (!email) {
            return NextResponse.json({ error: 'Email non fornita' }, { status: 400 });
        }

        const codiceFiscale = anagrafica?.codiceFiscale || residenza?.codiceFiscale || '';

        // Generiamo il QR Code che punta all'URL dello Scanner con l'ID integrato per riconoscimento universale
        const qrCodeDataUri = await QRCode.toDataURL(scanUrl || tessera_numero, {
            errorCorrectionLevel: 'H',
            margin: 1,
            color: {
                dark: '#082e3d', // Midnight Navy
                light: '#ffffff'
            }
        });

        const base64Data = qrCodeDataUri.replace(/^data:image\/png;base64,/, "");

        // Genera il PDF ufficiale della Tessera
        const pdfBase64 = await generateTesseraPDF(nome, tessera_numero, base64Data, codiceFiscale);

        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: process.env.SMTP_PORT === '465',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            },
        });

        const mailOptions = {
            from: `"Big Dance School" <${process.env.SMTP_USER}>`,
            to: email,
            subject: 'Benvenuto/a in Big Dance School - La tua Tessera Digitale del Socio',
            html: `
            <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #f7fdff; padding: 0; color: #1e293b;">
                
                <!-- HEADER BRAND BIG DANCE -->
                <div style="background-color: #082e3d; padding: 36px 24px; text-align: center; border-radius: 14px 14px 0 0; border-bottom: 4px solid #5bbfe0;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">Big Dance School</h1>
                    <p style="color: #a8e1f5; font-size: 15px; margin-top: 8px; margin-bottom: 0; font-weight: 500;">Tessera Digitale del Socio & Riepilogo Iscrizione</p>
                </div>

                <!-- CORPO EMAIL -->
                <div style="padding: 36px 28px; background-color: #ffffff; border-left: 1px solid #d6f2fc; border-right: 1px solid #d6f2fc;">
                    <h2 style="color: #0d4d66; font-size: 22px; margin-top: 0; margin-bottom: 14px;">Benvenuto/a ${nome}!</h2>
                    <p style="color: #475569; font-size: 15px; line-height: 1.65; margin-top: 0;">
                        Siamo felici di darti il benvenuto nella grande famiglia di <b>Big Dance School</b>! La tua iscrizione è stata registrata con successo nel nostro sistema.
                    </p>
                    <p style="color: #475569; font-size: 15px; line-height: 1.65;">
                        Di seguito trovi la tua <b>Tessera Digitale del Socio</b> con il tuo <b>QR Code identificativo personale</b>.
                    </p>

                    <!-- AVVISO UNIVERSALE QR CODE -->
                    <div style="background-color: #effaff; border-left: 4px solid #1a8fb5; border-radius: 8px; padding: 14px 16px; margin: 22px 0;">
                        <p style="margin: 0; font-size: 14px; color: #0d4d66; line-height: 1.55;">
                            📱 <b>Il tuo pass unico e permanente:</b> questo QR Code ti identifica in maniera univoca. Conservalo sul tuo smartphone: ti servirà sia in <b>Segreteria</b> per qualsiasi operazione amministrativa, sia all'<b>Ingresso</b> per la rilevazione automatica delle presenze ai corsi.
                        </p>
                    </div>

                    <!-- CARD TESSERA DIGITALE -->
                    <div style="background: linear-gradient(145deg, #f7fdff, #effaff); border: 2px solid #5bbfe0; border-radius: 18px; padding: 28px 20px; text-align: center; margin: 30px 0; box-shadow: 0 8px 24px rgba(13, 77, 102, 0.08);">
                        <div style="font-size: 12px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #1a8fb5; margin-bottom: 16px;">
                            Tessera Ufficiale del Socio
                        </div>
                        
                        <div style="background: #ffffff; display: inline-block; padding: 12px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border: 1px solid #d6f2fc;">
                            <img src="cid:qrcode" alt="QR Code Tessera" style="width: 190px; height: 190px; display: block; margin: 0 auto; border-radius: 6px;" />
                        </div>

                        <div style="margin-top: 18px; font-size: 24px; font-weight: 800; color: #082e3d; letter-spacing: 2px;">
                            ${tessera_numero}
                        </div>
                        <div style="font-size: 14px; font-weight: 600; color: #0d4d66; margin-top: 4px;">
                            ${nome}
                        </div>
                        <p style="color: #64748b; font-size: 13px; margin-top: 10px; margin-bottom: 0;">
                            Scansionabile in segreteria e all'ingresso della scuola
                        </p>
                    </div>

                    <!-- RIEPILOGO DATI ANAGRAFICI -->
                    <h3 style="color: #0d4d66; font-size: 17px; border-bottom: 2px solid #effaff; padding-bottom: 8px; margin-top: 30px;">Dati Iscrizione</h3>
                    
                    <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px;">
                        <tr>
                            <td style="padding: 9px 0; color: #64748b; width: 38%;"><strong>Codice Fiscale:</strong></td>
                            <td style="padding: 9px 0; color: #082e3d; font-weight: 600;">${codiceFiscale || 'N/D'}</td>
                        </tr>
                        <tr style="border-top: 1px solid #f1f5f9;">
                            <td style="padding: 9px 0; color: #64748b;"><strong>Indirizzo:</strong></td>
                            <td style="padding: 9px 0; color: #082e3d; font-weight: 500;">${residenza?.indirizzo || 'N/D'}${residenza?.provincia ? ` (${residenza.provincia})` : ''}</td>
                        </tr>
                        <tr style="border-top: 1px solid #f1f5f9;">
                            <td style="padding: 9px 0; color: #64748b;"><strong>Telefono:</strong></td>
                            <td style="padding: 9px 0; color: #082e3d; font-weight: 500;">${contatti?.telefono || 'N/D'}</td>
                        </tr>
                        <tr style="border-top: 1px solid #f1f5f9; background-color: #effaff;">
                            <td style="padding: 12px 10px; color: #0d4d66; border-radius: 8px 0 0 8px;"><strong>Corsi & Quota:</strong></td>
                            <td style="padding: 12px 10px; color: #1a8fb5; font-weight: 700; font-size: 15px; border-radius: 0 8px 8px 0;">
                                ${totale_prezzo && totale_prezzo > 0 ? `€ ${totale_prezzo.toFixed(2)} / mese` : 'Scelta e definizione in Segreteria'}
                            </td>
                        </tr>
                    </table>

                    <!-- NOTA ALLEGATO PDF -->
                    <div style="margin-top: 24px; padding: 14px; background-color: #f8fafc; border-radius: 10px; border: 1px dashed #cbd5e1; font-size: 13px; color: #475569;">
                        📎 <b>Allegato PDF:</b> Trovi in allegato a questa email la tua <b>tessera ufficiale in formato PDF</b> da salvare comodamente nel tuo smartphone o stampare.
                    </div>
                </div>

                <!-- FOOTER CON DATI ASSOCIAZIONE -->
                <div style="background-color: #f1f5f9; padding: 24px 20px; text-align: center; border-radius: 0 0 14px 14px; border: 1px solid #d6f2fc; border-top: none;">
                    <p style="color: #0d4d66; font-size: 13px; font-weight: 700; margin: 0 0 4px 0;">
                        Associazione Sportiva Dilettantistica Big Dance School
                    </p>
                    <p style="color: #64748b; font-size: 12px; margin: 0 0 10px 0;">
                        Via Pisana Livornese 23 - 57023 Cecina (LI) | C.F. 92051860499
                    </p>
                    <p style="color: #94a3b8; font-size: 11px; margin: 0;">
                        Questa è un'email automatica del sistema gestionale. Ti preghiamo di non rispondere a questo indirizzo.<br/>
                        &copy; ${new Date().getFullYear()} Big Dance School. Tutti i diritti riservati.
                    </p>
                </div>
            </div>
            `,
            attachments: [
                {
                    filename: 'Tessera_QRCode.png',
                    content: base64Data,
                    encoding: 'base64',
                    cid: 'qrcode'
                },
                {
                    filename: `Tessera_${nome.replace(/\s+/g, '_')}.pdf`,
                    content: pdfBase64,
                    encoding: 'base64',
                    contentType: 'application/pdf'
                }
            ]
        };

        const result = await transporter.sendMail(mailOptions);
        return NextResponse.json({ success: true, messageId: result.messageId });

    } catch (error: any) {
        console.error('API Send-Email Error:', error);
        return NextResponse.json({ error: error.message || 'Error occurred' }, { status: 500 });
    }
}
