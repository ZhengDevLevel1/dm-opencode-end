package com.flower.mall.module.file.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertThrows;

class FileStorageServiceTest {

    private final FileStorageService service = new FileStorageService(new AppProperties());

    @Test
    void catalogCategoriesRequireCatalogManagementPermission() {
        MockMultipartFile png = file("image.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A});

        BusinessException productDenied = assertThrows(BusinessException.class,
                () -> service.uploadImage(png, "product", false));
        assertThat(productDenied.getCode()).isEqualTo(403);
        BusinessException flowerDenied = assertThrows(BusinessException.class,
                () -> service.uploadImage(png, "flower", false));
        assertThat(flowerDenied.getCode()).isEqualTo(403);

        BusinessException backgroundDisabled = assertThrows(BusinessException.class,
                () -> service.uploadImage(png, "background", false));
        assertThat(backgroundDisabled.getCode()).isEqualTo(8001);
        BusinessException productAllowed = assertThrows(BusinessException.class,
                () -> service.uploadImage(png, "product", true));
        assertThat(productAllowed.getCode()).isEqualTo(8001);
    }

    @Test
    void enabledMinioRequiresExplicitCredentials() {
        AppProperties properties = new AppProperties();
        properties.getMinio().setEnabled(true);

        assertThatThrownBy(() -> new FileStorageService(properties))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MINIO_ACCESS_KEY");
    }

    @Test
    void acceptsMatchingImageSignatures() {
        assertThat(service.validateImage(file("a.jpg", "image/jpeg",
                new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x01}))).isEqualTo("image/jpeg");
        assertThat(service.validateImage(file("a.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00})))
                .isEqualTo("image/png");
        assertThat(service.validateImage(file("a.gif", "image/gif",
                "GIF89a".getBytes()))).isEqualTo("image/gif");
        assertThat(service.validateImage(file("a.webp", "image/webp",
                new byte[]{0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50})))
                .isEqualTo("image/webp");
    }

    @Test
    void rejectsMismatchedOrUnknownImageContent() {
        assertThatThrownBy(() -> service.validateImage(file("fake.png", "image/png",
                new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x01})))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.validateImage(file("fake.jpg", "image/jpeg",
                "<svg></svg>".getBytes())))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.validateImage(file("fake.gif", "image/gif",
                "GIF88a".getBytes())))
                .isInstanceOf(BusinessException.class);
    }

    private MockMultipartFile file(String name, String contentType, byte[] content) {
        return new MockMultipartFile("file", name, contentType, content);
    }
}
