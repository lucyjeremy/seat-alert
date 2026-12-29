package com.seatalert.inquiry;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Set;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.device.DeviceCookie;
import com.seatalert.inquiry.InquiryPhotos.Photo;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 학생이 문의를 보내고, 내가 보낸 문의와 답변을 보는 주소
@RestController
@RequestMapping("/api/inquiries")
class InquiryController {

	// 화면의 web/src/api/inquiries.ts와 칸 이름이 같아야 한다.
	record MyInquiry(Long id, InquiryKind kind, String content, boolean hasPhoto, Instant createdAt, String answer,
			Instant answeredAt) {
	}

	private final InquiryService inquiryService;
	private final InquiryPhotos inquiryPhotos;
	private final AdminDevices adminDevices;
	private final DeviceCookie deviceCookie;

	InquiryController(InquiryService inquiryService, InquiryPhotos inquiryPhotos, AdminDevices adminDevices,
			DeviceCookie deviceCookie) {
		this.inquiryService = inquiryService;
		this.inquiryPhotos = inquiryPhotos;
		this.adminDevices = adminDevices;
		this.deviceCookie = deviceCookie;
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	void create(@RequestParam InquiryKind kind, @RequestParam String content,
			@RequestParam(required = false) MultipartFile photo,
			@RequestHeader(name = HttpHeaders.USER_AGENT, required = false) String browser, HttpServletRequest request,
			HttpServletResponse response) throws IOException {
		byte[] data = photo == null || photo.isEmpty() ? null : photo.getBytes();
		inquiryService.create(deviceCookie.readOrCreate(request, response), kind, content, browser, data);
		adminDevices.alertNewInquiry();
	}

	@GetMapping
	List<MyInquiry> list(HttpServletRequest request, HttpServletResponse response) {
		List<Inquiry> inquiries = inquiryService.list(deviceCookie.readOrCreate(request, response));
		Set<Long> withPhoto = inquiryPhotos.findIdsWithPhoto(inquiries.stream().map(Inquiry::getId).toList());
		return inquiries.stream()
				.map(inquiry -> new MyInquiry(inquiry.getId(), inquiry.getKind(), inquiry.getContent(),
						withPhoto.contains(inquiry.getId()), inquiry.getCreatedAt(), inquiry.getAnswer(),
						inquiry.getAnsweredAt()))
				.toList();
	}

	@GetMapping("/{id}/photo")
	ResponseEntity<byte[]> photo(@PathVariable Long id, HttpServletRequest request, HttpServletResponse response) {
		return toResponse(inquiryService.findPhoto(deviceCookie.readOrCreate(request, response), id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 사진이에요")));
	}

	static ResponseEntity<byte[]> toResponse(Photo photo) {
		return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.type())).body(photo.data());
	}
}
