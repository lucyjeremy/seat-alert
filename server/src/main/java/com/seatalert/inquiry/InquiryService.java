package com.seatalert.inquiry;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.device.Device;
import com.seatalert.device.DeviceRepository;
import com.seatalert.inquiry.InquiryPhotos.Photo;

@Service
class InquiryService {

	private static final Logger log = LoggerFactory.getLogger(InquiryService.class);

	static final int MAX_LENGTH = 1000;
	// 장난으로 DB를 가득 채우지 못하게 하루에 받는 수를 정해둔다.
	static final int MAX_PER_DEVICE = 5;
	static final int MAX_PER_DAY = 200;
	static final int MAX_PHOTOS_PER_DAY = 60;

	private static final Duration DAY = Duration.ofDays(1);

	private final InquiryRepository inquiryRepository;
	private final InquiryPhotos inquiryPhotos;
	private final DeviceRepository deviceRepository;

	InquiryService(InquiryRepository inquiryRepository, InquiryPhotos inquiryPhotos,
			DeviceRepository deviceRepository) {
		this.inquiryRepository = inquiryRepository;
		this.inquiryPhotos = inquiryPhotos;
		this.deviceRepository = deviceRepository;
	}

	// photo는 사진을 안 붙였으면 null
	@Transactional
	public Inquiry create(String token, InquiryKind kind, String content, String browser, byte[] photo) {
		String text = requireText(content);
		Photo checkedPhoto = photo == null ? null : checkPhoto(photo);

		Instant now = Instant.now();
		Long deviceId = deviceRepository.getOrCreateId(token);
		Instant yesterday = now.minus(DAY);
		if (inquiryRepository.countByDeviceIdAndCreatedAtAfter(deviceId, yesterday) >= MAX_PER_DEVICE) {
			throw tooMany();
		}
		// 한 사람이 기기를 바꿔 가며 가득 채운 것일 수 있다. 진짜 문의까지 막히니 바로 알 수 있게 오류로 남긴다.
		if (inquiryRepository.countByCreatedAtAfter(yesterday) >= MAX_PER_DAY
				|| checkedPhoto != null && inquiryRepository.countPhotosAfter(yesterday) >= MAX_PHOTOS_PER_DAY) {
			log.error("하루에 받는 문의가 가득 차서 새 문의를 막고 있어요");
			throw tooMany();
		}

		Inquiry inquiry = inquiryRepository.saveAndFlush(new Inquiry(deviceId, kind, text, shorten(browser), now));
		if (checkedPhoto != null) {
			inquiryPhotos.save(inquiry.getId(), checkedPhoto);
		}
		return inquiry;
	}

	@Transactional(readOnly = true)
	public List<Inquiry> list(String token) {
		return deviceRepository.findByToken(token)
				.map(device -> inquiryRepository.findByDeviceIdOrderByIdDesc(device.getId()))
				.orElse(List.of());
	}

	// 내가 쓴 문의의 사진만 볼 수 있다.
	@Transactional(readOnly = true)
	public Optional<Photo> findPhoto(String token, Long inquiryId) {
		return deviceRepository.findByToken(token)
				.map(Device::getId)
				.flatMap(deviceId -> inquiryRepository.findByIdAndDeviceId(inquiryId, deviceId))
				.flatMap(inquiry -> inquiryPhotos.find(inquiry.getId()));
	}

	@Transactional
	public Inquiry answer(Long inquiryId, String answer) {
		String text = requireText(answer);
		Inquiry inquiry = inquiryRepository.findById(inquiryId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 문의예요"));
		inquiry.answer(text, Instant.now());
		return inquiry;
	}

	private static ResponseStatusException tooMany() {
		return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "오늘은 문의를 더 받을 수 없어요");
	}

	private static String requireText(String text) {
		// 브라우저는 줄바꿈 하나를 두 글자(CR, LF)로 바꿔서 보낸다. 화면에서 센 글자 수와 같아지게 되돌린다.
		String stripped = text == null ? "" : text.replace("\r\n", "\n").strip();
		if (stripped.isEmpty() || stripped.length() > MAX_LENGTH) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "내용은 1자에서 " + MAX_LENGTH + "자까지 쓸 수 있어요");
		}
		return stripped;
	}

	private static Photo checkPhoto(byte[] data) {
		String type = InquiryPhotos.readType(data)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "사진 파일이 아니에요"));
		return new Photo(type, data);
	}

	private static String shorten(String browser) {
		return browser == null || browser.length() <= 300 ? browser : browser.substring(0, 300);
	}
}
