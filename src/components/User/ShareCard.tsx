// the profile's og image, shared as a file where the device can, opened otherwise
export const shareProfileCard = async (image: string, login: string, url: string) => {
  try {
    const blob = await fetch(image).then((response) => response.blob());
    const file = new File([blob], `moddex-${login}.png`, { type: 'image/png' });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], url, title: `${login} · moddex` });
      return;
    }

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch {
    window.open(image, '_blank', 'noopener');
  }
};
