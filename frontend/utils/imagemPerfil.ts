export function redimensionarFotoPerfil(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!arquivo.type.startsWith("image/")) {
      reject(new Error("Selecione um arquivo de imagem válido."));
      return;
    }

    const reader = new FileReader();
    reader.onload = (evento) => {
      const img = new Image();
      img.onload = () => {
        const tamanho = 160;
        const canvas = document.createElement("canvas");
        canvas.width = tamanho;
        canvas.height = tamanho;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }

        // Recorte centralizado quadrado (cover)
        const menorLado = Math.min(img.width, img.height);
        const sx = (img.width - menorLado) / 2;
        const sy = (img.height - menorLado) / 2;

        ctx.drawImage(img, sx, sy, menorLado, menorLado, 0, 0, tamanho, tamanho);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => reject(new Error("Falha ao ler a imagem."));
      img.src = evento.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Erro ao abrir o arquivo."));
    reader.readAsDataURL(arquivo);
  });
}