"use client"

import { useEffect, useState, useRef } from "react"
import { Html5QrcodeScanner, Html5QrcodeScanType } from "html5-qrcode"
import { useRouter } from "next/navigation"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { QrCode, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"

interface AdminQrScannerProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    mode?: "segreteria" | "presenze"
    onScanSuccess?: (id: string) => void
}

export function AdminQrScanner({ open, onOpenChange, mode = "presenze", onScanSuccess }: AdminQrScannerProps) {
    const router = useRouter()
    const [error, setError] = useState<string | null>(null)
    const [manualId, setManualId] = useState("")

    const scannerRef = useRef<Html5QrcodeScanner | null>(null)
    const lastScannedRef = useRef<{ id: string, time: number } | null>(null)

    useEffect(() => {
        if (!open) {
            if (scannerRef.current) {
                scannerRef.current.clear().catch(e => console.error("Failed to clear scanner", e))
                scannerRef.current = null
            }
            return
        }

        // Delay to ensure the DOM element exists and Dialog animation is complete
        const timer = setTimeout(() => {
            if (!document.getElementById("reader")) return;

            const scanner = new Html5QrcodeScanner(
                "reader",
                {
                    fps: 10,
                    qrbox: { width: 250, height: 250 },
                    supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
                    videoConstraints: {
                        facingMode: { ideal: "environment" },
                    }
                },
                false
            )

            scannerRef.current = scanner

            scanner.render(
                (decodedText) => {
                    // Cerca di estrarre l'ID, sia se è un URL (nuovo formato) o altro
                    let idAllievo = null;
                    try {
                        if (decodedText.includes('id=')) {
                            const url = new URL(decodedText);
                            idAllievo = url.searchParams.get('id');
                        } else if (decodedText.startsWith("sd-allievo:")) {
                            idAllievo = decodedText.split(":")[1];
                        } else if (decodedText.trim()) {
                            idAllievo = decodedText.trim();
                        }
                    } catch (e) {
                        // Fallback try regex if not a valid url format but contains id=
                        const match = decodedText.match(/id=([^&]+)/);
                        if (match) {
                            idAllievo = match[1];
                        } else if (decodedText.trim()) {
                            idAllievo = decodedText.trim();
                        }
                    }

                    if (idAllievo) {
                        // Evita scansioni multiple dello stesso ID in meno di 3 secondi
                        const now = Date.now();
                        if (lastScannedRef.current && lastScannedRef.current.id === idAllievo && (now - lastScannedRef.current.time) < 3000) {
                            return; // Ignora se scannerizzato di recente
                        }
                        lastScannedRef.current = { id: idAllievo, time: now };

                        if (onScanSuccess) {
                            // Modalità Scanner Continuo (es. Presenze Rapide)
                            onScanSuccess(idAllievo);
                        } else {
                            // Modalità Classica (Singola apertura)
                            scanner.clear()
                            onOpenChange(false)
                            const url = mode === "segreteria" 
                                ? `/admin/scanner?id=${idAllievo}&full=true` 
                                : `/admin/scanner?id=${idAllievo}`
                            router.push(url)
                        }
                    } else {
                        setError("QR Code non valido. Assicurati che sia una tessera della scuola.")
                    }
                },
                (err) => {
                    // Silently fail most frames
                }
            )
        }, 500) // Aumentato il delay per dare tempo all'animazione della modale di finire su iOS

        // Cleanup on unmount
        return () => {
            clearTimeout(timer)
            if (scannerRef.current) {
                scannerRef.current.clear().catch(e => console.error("Failed to clear scanner", e))
                scannerRef.current = null
            }
        }
    }, [open, router, onOpenChange])

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <QrCode className="h-5 w-5" />
                        Scansione Tessera Allievo
                    </DialogTitle>
                    <DialogDescription>
                        Inquadra il QR Code generato dal Totem o dall'app per aprire la scheda pagamenti.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col items-center justify-center min-h-[300px] border rounded-lg bg-muted/50 overflow-hidden relative">
                    <style dangerouslySetInnerHTML={{__html: `
                        #reader video {
                            object-fit: cover !important;
                            width: 100% !important;
                            min-height: 250px !important;
                        }
                    `}} />
                    <div id="reader" className="w-full" />

                    {/* Custom Error Overlay if invalid QR is scanned */}
                    {error && (
                        <div className="absolute inset-x-0 bottom-0 bg-destructive/90 text-destructive-foreground p-3 text-sm text-center flex items-center justify-between">
                            <span>{error}</span>
                            <Button variant="ghost" size="icon" onClick={() => setError(null)} className="h-6 w-6 rounded-full hover:bg-destructive">
                                <XCircle className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>

                <div className="flex flex-col gap-2 mt-2 border-t pt-4">
                    <p className="text-sm font-medium text-center mb-1">Oppure ricerca manuale</p>
                    <div className="flex gap-2">
                        <input 
                            type="text" 
                            placeholder="Incolla l'ID o Codice Tessera..." 
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            value={manualId}
                            onChange={(e) => setManualId(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && manualId.trim()) {
                                    onOpenChange(false);
                                    const url = mode === "segreteria" 
                                        ? `/admin/scanner?id=${manualId.trim()}&full=true` 
                                        : `/admin/scanner?id=${manualId.trim()}`
                                    router.push(url);
                                }
                            }}
                        />
                        <Button 
                            onClick={() => {
                                if (manualId.trim()) {
                                    onOpenChange(false);
                                    const url = mode === "segreteria" 
                                        ? `/admin/scanner?id=${manualId.trim()}&full=true` 
                                        : `/admin/scanner?id=${manualId.trim()}`
                                    router.push(url);
                                }
                            }}
                        >
                            Cerca
                        </Button>
                    </div>
                </div>

                {/* CSS iniettato per forzare lo stile grafico del modulo scanner Html5-Qrcode */}
                <style dangerouslySetInnerHTML={{__html: `
                    #reader__dashboard_section_csr span {
                        display: none !important; /* Nasconde il testo Camera Selection */
                    }
                    #html5-qrcode-select-camera {
                        display: none !important; /* Nasconde a forza la tendina di selezione telecamera */
                    }
                    #html5-qrcode-button-camera-permission,
                    #html5-qrcode-button-camera-start,
                    #html5-qrcode-button-camera-stop {
                        background-color: var(--primary) !important; /* Colore scuro primario adattato al tema */
                        color: var(--primary-foreground) !important;
                        border: none !important;
                        border-radius: 8px !important;
                        padding: 12px 24px !important;
                        font-size: 16px !important;
                        font-weight: bold !important;
                        cursor: pointer !important;
                        width: 100% !important;
                        max-width: 300px !important;
                        margin: 10px auto !important;
                        display: block !important;
                        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1) !important;
                        transition: all 0.2s ease-in-out !important;
                    }
                    #html5-qrcode-button-camera-permission:active,
                    #html5-qrcode-button-camera-start:active,
                    #html5-qrcode-button-camera-stop:active {
                        transform: scale(0.95) !important;
                    }
                    #html5-qrcode-button-camera-stop {
                        background-color: var(--destructive) !important; /* Colore distruttivo del tema */
                    }
                    #html5-qrcode-anchor-scan-type-change {
                        display: none !important; /* Nasconde link "Scan image file" */
                    }
                `}} />
            </DialogContent>
        </Dialog>
    )
}
