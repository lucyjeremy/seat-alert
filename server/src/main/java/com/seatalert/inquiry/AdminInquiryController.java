package com.seatalert.inquiry;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.admin.AdminOnly;
import com.seatalert.device.DeviceCookie;
import com.seatalert.inquiry.DeviceStates.DeviceState;
import com.seatalert.push.DeviceAlerter;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 관리자가 문의를 보고 답변하는 주소
@AdminOnly
@RestController
@RequestMapping("/api/admin/inquiries")
public class AdminInquiryController {

	private static final Limit MAX = Limit.of(100);

	// alertsOn, grade, favorites는 '알림이 안 왔어요'의 원인을 찾는 데 쓴다. 지금 상태라서 문의한 때와 다를 수 있다.
	record AdminInquiry(Long id, InquiryKind kind, String content, boolean hasPhoto, String browser, Instant createdAt,
			String answer, Instant answeredAt, boolean alertsOn, Integer grade, int favorites) {
	}

	// waiting: 아직 답변하지 않은 문의 수. alertsMe: 이 기기로 새 문의 알림이 오는지
	record InquiryList(long waiting, boolean alertsMe, List<AdminInquiry> inquiries) {
	}

	record AnswerRequest(String answer) {
	}

	record AnswerResult(boolean notified) {
	}

	private final InquiryRepository inquiryRepository;
	private final InquiryService inquiryService;
	private final InquiryPhotos inquiryPhotos;
	private final DeviceStates deviceStates;
	private final AdminDevices adminDevices;
	private final DeviceAlerter deviceAlerter;
	private final DeviceCookie deviceCookie;

	AdminInquiryController(InquiryRepository inquiryRepository, InquiryService inquiryService,
			InquiryPhotos inquiryPhotos, DeviceStates deviceStates, AdminDevices adminDevices,
			DeviceAlerter deviceAlerter, DeviceCookie deviceCookie) {
		this.inquiryRepository = inquiryRepository;
		this.inquiryService = inquiryService;
		this.inquiryPhotos = inquiryPhotos;
		this.deviceStates = deviceStates;
		this.adminDevices = adminDevices;
		this.deviceAlerter = deviceAlerter;
		this.deviceCookie = deviceCookie;
	}

	@GetMapping
	public InquiryList list(HttpServletRequest request, HttpServletResponse response) {
		List<Inquiry> inquiries = inquiryRepository.findAllByOrderByIdDesc(MAX);
		Set<Long> withPhoto = inquiryPhotos.findIdsWithPhoto(inquiries.stream().map(Inquiry::getId).toList());
		Map<Long, DeviceState> states = deviceStates
				.find(inquiries.stream().map(Inquiry::getDeviceId).distinct().toList())
				.stream()
				.collect(Collectors.toMap(DeviceState::deviceId, Function.identity()));
		return new InquiryList(inquiryRepository.countByAnswerIsNull(),
				adminDevices.contains(deviceCookie.readOrCreate(request, response)),
				inquiries.stream()
						.map(inquiry -> toResponse(inquiry, withPhoto.contains(inquiry.getId()),
								states.get(inquiry.getDeviceId())))
						.toList());
	}

	@GetMapping("/{id}/photo")
	public ResponseEntity<byte[]> photo(@PathVariable Long id) {
		return InquiryController.toResponse(inquiryPhotos.find(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 사진이에요")));
	}

	// 답변을 저장하고 학생에게 알림을 보낸다. 다시 쓰면 고쳐지고 알림도 다시 간다.
	@PutMapping("/{id}/answer")
	public AnswerResult answer(@PathVariable Long id, @RequestBody AnswerRequest body) {
		Inquiry inquiry = inquiryService.answer(id, body.answer());
		return new AnswerResult(deviceAlerter.send(inquiry.getDeviceId(), "문의에 답변이 왔어요", "눌러서 답변을 확인하세요.",
				"inquiry-" + id, "/inquiries"));
	}

	// 새 문의가 오면 지금 이 기기로 알림을 받는다.
	@PutMapping("/alerts-me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void startAlertingMe(HttpServletRequest request, HttpServletResponse response) {
		adminDevices.add(deviceCookie.readOrCreate(request, response));
	}

	@DeleteMapping("/alerts-me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void stopAlertingMe(HttpServletRequest request, HttpServletResponse response) {
		adminDevices.remove(deviceCookie.readOrCreate(request, response));
	}

	private static AdminInquiry toResponse(Inquiry inquiry, boolean hasPhoto, DeviceState state) {
		return new AdminInquiry(inquiry.getId(), inquiry.getKind(), inquiry.getContent(), hasPhoto,
				inquiry.getBrowser(), inquiry.getCreatedAt(), inquiry.getAnswer(), inquiry.getAnsweredAt(),
				state != null && state.alertsOn(), state == null ? null : state.grade(),
				state == null ? 0 : state.favorites());
	}
}
